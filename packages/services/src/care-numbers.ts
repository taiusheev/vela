/**
 * The founder's Care numbers (ADR-63), for the admin review page: how many needs Vela noticed, how
 * many the founder dropped, how many the family acted on, and, the stop signal, whether a parent
 * answers less since she said yes to noticing. Counts come from `events` (no words, kept 24
 * months) and from exchange times, so they outlive the 30-day life of the needs themselves.
 */
import { consents, events, exchanges, families, members } from "@vela/db";
import { and, eq, gte, inArray, isNotNull, isNull, lt, min } from "drizzle-orm";
import { type AdminContext, recordAdminView } from "./admin.ts";
import { type CareReviewItem, loadCareQueue } from "./care.ts";
import type { Deps } from "./deps.ts";

const DAY_MS = 86_400_000;

/** The window the totals cover, and the before/after window of her answer rate. */
export const CARE_NUMBERS_DAYS = 30;
export const CARE_RATE_DAYS = 28;
/** A fall in her answer rate larger than this, since her yes, is the signal to stop and look. */
export const CARE_STOP_DROP = 0.25;

export interface CareParentRate {
  readonly familyId: string;
  readonly familyName: string;
  readonly memberId: string;
  readonly name: string;
  readonly yesAt: Date;
  /** Answered / delivered in the 28 days before her yes, or null when nothing was delivered. */
  readonly before: number | null;
  /** Answered / delivered since her yes (at most 28 days), or null when nothing was delivered. */
  readonly after: number | null;
  /** True when both rates exist and `after` is more than 25% below `before`. */
  readonly stop: boolean;
}

export interface CareNumbers {
  readonly days: number;
  readonly familiesWithYes: number;
  readonly noticed: number;
  /** Needs noticed per family with a yes, over the window, scaled to 30 days. */
  readonly perFamilyMonth: number | null;
  readonly reviewed: {
    readonly approved: number;
    readonly edited: number;
    readonly dropped: number;
  };
  /** Dropped / reviewed. */
  readonly droppedShare: number | null;
  readonly actions: Readonly<Record<string, number>>;
  /** Needs the family took care of (done or "I'll call her") / needs that reached the family. */
  readonly actedShare: number | null;
  readonly declinedByHer: number;
  readonly parents: readonly CareParentRate[];
}

function share(part: number, whole: number): number | null {
  return whole === 0 ? null : part / whole;
}

async function answerRate(
  deps: Pick<Deps, "db">,
  memberId: string,
  from: Date,
  to: Date,
): Promise<number | null> {
  const rows = await deps.db
    .select({ answeredAt: exchanges.answeredAt })
    .from(exchanges)
    .where(
      and(
        eq(exchanges.recipientId, memberId),
        isNotNull(exchanges.deliveredAt),
        gte(exchanges.deliveredAt, from),
        lt(exchanges.deliveredAt, to),
      ),
    );
  if (rows.length === 0) return null;
  return rows.filter((row) => row.answeredAt !== null).length / rows.length;
}

export async function loadCareNumbers(deps: Pick<Deps, "db">, now: Date): Promise<CareNumbers> {
  const since = new Date(now.getTime() - CARE_NUMBERS_DAYS * DAY_MS);
  const counted = await deps.db
    .select({ name: events.name, familyId: events.familyId, props: events.props })
    .from(events)
    .where(
      and(
        inArray(events.name, ["care_need_noticed", "care_need_reviewed", "care_need_action"]),
        gte(events.at, since),
      ),
    );

  let noticed = 0;
  let reachedFamilyDirectly = 0;
  const reviewed = { approved: 0, edited: 0, dropped: 0 };
  const actions: Record<string, number> = {};
  for (const row of counted) {
    const props = row.props as Record<string, unknown>;
    if (row.name === "care_need_noticed") {
      noticed += 1;
      if (props.review === false) reachedFamilyDirectly += 1;
    } else if (row.name === "care_need_reviewed") {
      const outcome = props.outcome;
      if (outcome === "approved" || outcome === "edited" || outcome === "dropped") {
        reviewed[outcome] += 1;
      }
    } else {
      const action = typeof props.action === "string" ? props.action : "other";
      actions[action] = (actions[action] ?? 0) + 1;
    }
  }

  const yeses = await deps.db
    .select({
      memberId: consents.memberId,
      yesAt: min(consents.givenAt),
    })
    .from(consents)
    .where(
      and(
        eq(consents.kind, "care_noticing"),
        eq(consents.answer, "yes"),
        isNotNull(consents.memberId),
      ),
    )
    .groupBy(consents.memberId);
  const memberIds = yeses.flatMap((row) => (row.memberId === null ? [] : [row.memberId]));
  const people =
    memberIds.length === 0
      ? []
      : await deps.db
          .select({ member: members, family: families })
          .from(members)
          .innerJoin(families, eq(families.id, members.familyId))
          .where(and(inArray(members.id, memberIds), isNull(families.deletedAt)));

  const parents: CareParentRate[] = [];
  for (const { member, family } of people) {
    const yesAt = yeses.find((row) => row.memberId === member.id)?.yesAt;
    if (yesAt === null || yesAt === undefined) continue;
    const yes = new Date(yesAt);
    const before = await answerRate(
      deps,
      member.id,
      new Date(yes.getTime() - CARE_RATE_DAYS * DAY_MS),
      yes,
    );
    const afterEnd = new Date(Math.min(now.getTime(), yes.getTime() + CARE_RATE_DAYS * DAY_MS));
    const after = await answerRate(deps, member.id, yes, afterEnd);
    parents.push({
      familyId: family.id,
      familyName: family.name,
      memberId: member.id,
      name: member.addressForm ?? member.displayName,
      yesAt: yes,
      before,
      after,
      stop:
        before !== null && after !== null && before > 0 && after < before * (1 - CARE_STOP_DROP),
    });
  }
  parents.sort((a, b) => a.yesAt.getTime() - b.yesAt.getTime());

  const familiesWithYes = new Set(parents.map((row) => row.familyId)).size;
  const reachedFamily = reachedFamilyDirectly + reviewed.approved + reviewed.edited;
  const acted = (actions.done ?? 0) + (actions.call ?? 0);
  return {
    days: CARE_NUMBERS_DAYS,
    familiesWithYes,
    noticed,
    perFamilyMonth: familiesWithYes === 0 ? null : noticed / familiesWithYes,
    reviewed,
    droppedShare: share(reviewed.dropped, reviewed.approved + reviewed.edited + reviewed.dropped),
    actions,
    actedShare: share(acted, reachedFamily),
    declinedByHer: actions.declined ?? 0,
    parents,
  };
}

/** The admin Care page: the needs waiting for review, and the numbers. */
export interface AdminCare {
  readonly queue: readonly CareReviewItem[];
  readonly numbers: CareNumbers;
}

/**
 * Reads the review queue and the numbers. The queue shows her words, so opening it writes a `view`
 * row in each listed family's access log, as the family page does.
 */
export async function loadAdminCare(deps: Deps, ctx: AdminContext): Promise<AdminCare> {
  const now = deps.clock.now();
  const queue = await loadCareQueue(deps, now);
  const numbers = await loadCareNumbers(deps, now);
  await recordAdminView(deps, ctx, {
    familyIds: [...new Set(queue.map((item) => item.familyId))],
    memberId: null,
    what: "/admin/care",
  });
  return { queue, numbers };
}
