/**
 * Care (ADR-63): Vela notices an everyday need she states plainly in her answer (rice running low,
 * the water heater broken, a ride to the market), under her own yes (`consent.care_noticing@1`).
 * The founder checks each need first (`CARE_REVIEW`), then her family sees it on Today and takes
 * care of it: a shop's own page opens on their phone and they order and pay there, or they call her,
 * or pass it to a sibling. When one of them says it is done, she gets a warm line in their name.
 *
 * Hard lines, enforced here: Vela never orders, never holds or asks for money, and never sends her a
 * link or a payment request (her warm line is fixed copy, her item word and a name). Health needs
 * only under her health-words yes, and never a medicine's name. Her words in a need go 30 days after
 * her answer, at once on her "No need", and with every untaken need on her "stop noticing". Logs
 * carry ids, kinds and counts, never her words.
 */
import type { AiOutcome, CareNeedItem, CareNeeds, FlagResult } from "@vela/ai";
import {
  type ApiCare,
  type ApiCareDone,
  type ApiCareNeed,
  type ApiCareParent,
  type ApiMutationResponse,
  AskCare,
  CARE_CONSENT_VERSION,
  type CareActionInput,
  CareActionInput as CareActionSchema,
  type CareConsentState,
  type CareDropReason,
  type CareKind,
  type CareStatus,
  type InboundEvent,
  type Lang,
} from "@vela/contracts";
import { type MessageKey, t } from "@vela/copy";
import { encodeButton, outboundKey } from "@vela/core";
import {
  type Answer,
  adminAccessLog,
  answers,
  type CareNeed,
  careNeeds,
  consents,
  type Exchange,
  type Family,
  families,
  type Member,
  members,
  type VelaTransaction,
} from "@vela/db";
import { and, desc, eq, gt, gte, inArray, isNull, lte, ne } from "drizzle-orm";
import { authorizeFamilyAccess, type SessionIdentity } from "./api-access.ts";
import { type AfterCommit, nothingAfterCommit } from "./api-after-commit.ts";
import { ApiIdempotencyError, runApiMutation } from "./api-idempotency.ts";
import { inAskersWords } from "./arrivals.ts";
import { careShopLinks } from "./care-shops.ts";
import type { Deps } from "./deps.ts";
import { errorLabel, VelaError } from "./errors.ts";
import { recordEvent } from "./events.ts";
import { fitMessageText } from "./format.ts";
import { insertOutbound } from "./gateway.ts";
import { chatConsentEvidence } from "./proofs.ts";
import {
  channelLinkOfMember,
  hasHealthWordsConsent,
  keptLightMembersOfFamily,
  MESSENGER,
  memberByChannelUser,
  type Queryable,
} from "./repo.ts";
import { sourceWords } from "./rich-memories.ts";

const DAY_MS = 86_400_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Her words in a need last as long as the answer's words: 30 days (retention). */
export const CARE_NEED_DAYS = 30;
/** A need of a kind still waiting is not noticed again for this long ("rice is low" every day). */
export const CARE_REPEAT_DAYS = 3;
/** An organiser may ask her again only after this long without her answer. */
export const CARE_ASK_AGAIN_DAYS = 7;

/** Statuses the family still sees as waiting for someone. */
const WAITING: readonly CareStatus[] = ["open", "passed"];
/** Statuses that are not yet taken care of: deleted on her "stop noticing". */
const UNTAKEN: readonly CareStatus[] = ["review", "open", "passed"];
/** The ends a family member's tap can reach, shown in the family's "taken care of" list. */
const ENDED: readonly CareStatus[] = ["done", "calling", "not_needed", "declined"];

/**
 * Words that make a need about her health: then it is kept only under her health-words yes. Broad
 * on purpose, in English and Traditional Chinese: a dropped need costs little, a health word
 * passed on without her yes costs her trust (ADR-27, ADR-47).
 */
const HEALTH: readonly RegExp[] = [
  /\b(pain|ache|hurt\w*|sore|ill|illness|sick|fever|cough|flu|injur\w*|fell|fall|dizz\w*|doctor|dr\.?|nurse|clinic|hospital\w*|surgery|scan|x-?ray|test results?|diagnos\w*|therapy|medicine|medication|meds|pills?|tablets?|prescription|refill|dose|injection|vaccin\w*|pharmacy|chemist|blood pressure|sugar|diabet\w*|heart|knee|back|hip|insulin)\b/i,
  /(痛|疼|病|不舒服|發燒|咳嗽|感冒|受傷|跌倒|摔|頭暈|醫|護士|診所|開刀|手術|檢查|報告|診斷|治療|藥|針|疫苗|血壓|血糖|糖尿|心臟|膝|腰|骨|復健|洗腎|慢箋|處方)/u,
];

/** Whether a need's words touch her health. */
export function careTouchesHealth(...texts: readonly (string | null)[]): boolean {
  return texts.some((text) => text !== null && HEALTH.some((pattern) => pattern.test(text)));
}

/** No link, number to pay, or price ever reaches her or the family's line (ADR-63). */
const NO_LINKS_OR_MONEY =
  /(https?:|www\.|\.com|\.tw\b|NT\$|\$\s?\d|\d+\s?元|匯款|轉帳|付款|pay\b)/i;

export interface CareScreen {
  flag: AiOutcome<FlagResult>;
}

/** The code-side checks one model need must pass before it is kept; null means keep it. */
export function careNeedProblem(
  need: CareNeedItem,
  words: string,
  healthWords: boolean,
): "quote_not_found" | "health_without_consent" | "link_or_money" | null {
  const quote = need.quote.trim();
  if (quote.length < 2 || !words.includes(quote)) return "quote_not_found";
  if (!healthWords && careTouchesHealth(quote, need.line, need.item)) {
    return "health_without_consent";
  }
  if (
    NO_LINKS_OR_MONEY.test(need.line) ||
    (need.item !== null && NO_LINKS_OR_MONEY.test(need.item))
  )
    return "link_or_money";
  return null;
}

/**
 * Her current care yes, given at or before `at` and not withdrawn: only answers after her yes are
 * read for needs, as with her health words.
 */
export async function hasCareConsent(db: Queryable, memberId: string, at: Date): Promise<boolean> {
  const rows = await db
    .select({ id: consents.id })
    .from(consents)
    .where(
      and(
        eq(consents.memberId, memberId),
        eq(consents.kind, "care_noticing"),
        eq(consents.answer, "yes"),
        lte(consents.givenAt, at),
        isNull(consents.withdrawnAt),
      ),
    )
    .limit(1);
  return rows.length > 0;
}

/**
 * Reads one understood answer for needs and keeps the ones code accepts (ADR-63). Runs only where
 * `CARE` is on, for her own words (typed or spoken), under her care yes, and never on a flagged
 * answer (a fall or pain goes through the flag, not a shop). Never throws, and logs only counts and
 * reasons. Returns how many needs were kept.
 */
export async function noticeCareNeeds(
  deps: Deps,
  ctx: {
    answer: Answer;
    member: Member;
    family: Family;
    exchange: Exchange;
    askerName: string | null;
  },
  screen: CareScreen,
  logCall: (outcome: AiOutcome<CareNeeds>) => Promise<void>,
): Promise<number> {
  const { answer, member, family, exchange } = ctx;
  try {
    if (deps.config.care !== true) return 0;
    const words = sourceWords(answer);
    if (words === null || words.text.trim().length === 0) return 0;
    if (!screen.flag.ok || screen.flag.value.flag || answer.flag) {
      deps.logger.info("care_skipped", { answerId: answer.id, reason: "flagged" });
      return 0;
    }
    if (!(await hasCareConsent(deps.db, member.id, answer.receivedAt))) return 0;
    const healthWords = await hasHealthWordsConsent(deps.db, member.id, answer.receivedAt);
    const outcome = await deps.ai.careNeeds({
      lang: member.language,
      lineLang: family.language,
      addressForm: member.addressForm ?? member.displayName,
      ask:
        exchange.text === null || exchange.text.trim() === ""
          ? null
          : {
              askerName: ctx.askerName ?? "Vela",
              type: exchange.type === "hello" ? "question" : exchange.type,
              text: exchange.text,
            },
      answer: { kind: answer.kind, text: words.text },
      healthWordsConsent: healthWords,
    });
    await logCall(outcome);
    if (!outcome.ok) {
      deps.logger.warn("care_notice_failed", { answerId: answer.id });
      return 0;
    }
    const now = deps.clock.now();
    const reviewFirst = deps.config.careReview !== false;
    let kept = 0;
    const seen = new Set<CareKind>();
    for (const need of outcome.value.needs) {
      const problem = careNeedProblem(need, words.text, healthWords);
      if (problem !== null || seen.has(need.kind)) {
        deps.logger.info("care_need_refused", {
          answerId: answer.id,
          kind: need.kind,
          reason: problem ?? "same_kind",
        });
        continue;
      }
      seen.add(need.kind);
      const made = await deps.db.transaction(async (tx) => {
        // Under her member row's lock, as "stop noticing" takes it: a need is never written after
        // her yes was withdrawn, and two answers at once cannot both add the same waiting kind.
        const [current] = await tx
          .select()
          .from(members)
          .where(eq(members.id, member.id))
          .for("update");
        if (
          current === undefined ||
          current.leftAt !== null ||
          !(await hasCareConsent(tx, member.id, answer.receivedAt))
        ) {
          return false;
        }
        const [waiting] = await tx
          .select({ id: careNeeds.id })
          .from(careNeeds)
          .where(
            and(
              eq(careNeeds.memberId, member.id),
              eq(careNeeds.kind, need.kind),
              inArray(careNeeds.status, [...UNTAKEN]),
              gt(careNeeds.createdAt, new Date(now.getTime() - CARE_REPEAT_DAYS * DAY_MS)),
            ),
          )
          .limit(1);
        if (waiting !== undefined) return false;
        const inserted = await tx
          .insert(careNeeds)
          .values({
            familyId: family.id,
            memberId: member.id,
            answerId: answer.id,
            kind: need.kind,
            quote: need.quote.trim(),
            line: need.line.trim(),
            item: need.item?.trim() || null,
            status: reviewFirst ? "review" : "open",
            createdAt: now,
            expiresAt: new Date(answer.receivedAt.getTime() + CARE_NEED_DAYS * DAY_MS),
          })
          .onConflictDoNothing()
          .returning({ id: careNeeds.id });
        if (inserted.length === 0) return false;
        await recordEvent(
          tx,
          {
            name: "care_need_noticed",
            familyId: family.id,
            memberId: member.id,
            props: { kind: need.kind, review: reviewFirst },
          },
          now,
        );
        return true;
      });
      if (made) kept += 1;
    }
    deps.logger.info("care_noticed", { answerId: answer.id, kept });
    return kept;
  } catch (error) {
    deps.logger.error("care_notice_error", { answerId: answer.id, error: errorLabel(error) });
    return 0;
  }
}

// Her yes -------------------------------------------------------------------------------------------

/** Her latest answer to being noticed, for the family's card. */
export async function careConsentStateOf(
  db: Queryable,
  member: Pick<Member, "id" | "careAskedAt">,
): Promise<CareConsentState> {
  const [row] = await db
    .select()
    .from(consents)
    .where(and(eq(consents.memberId, member.id), eq(consents.kind, "care_noticing")))
    .orderBy(desc(consents.givenAt), desc(consents.id))
    .limit(1);
  const asked = member.careAskedAt;
  if (row !== undefined && (asked === null || row.givenAt.getTime() >= asked.getTime())) {
    if (row.answer === "no") return "no";
    return row.withdrawnAt === null ? "yes" : "withdrawn";
  }
  return asked === null ? (row === undefined ? "none" : "withdrawn") : "asked";
}

function canAskNow(state: CareConsentState, member: Pick<Member, "careAskedAt">, now: Date) {
  if (state === "yes") return false;
  const asked = member.careAskedAt;
  return asked === null || now.getTime() - asked.getTime() >= CARE_ASK_AGAIN_DAYS * DAY_MS;
}

function nameOf(member: Pick<Member, "addressForm" | "displayName">): string {
  return member.addressForm ?? member.displayName;
}

/**
 * "Ask Mom" (`POST /v1/families/:familyId/care/ask`): Vela asks her in her own chat, in her
 * language, whether it may notice what she needs for her family. Any live family member but her may
 * ask; once a week at most; not when she already said yes. 404 for a member who is not her family's
 * kept-light member or has no messenger; 409 when it is too soon or she already said yes.
 */
export async function askCareConsent(
  deps: Pick<Deps, "db" | "clock"> & { config: Pick<Deps["config"], "care"> },
  identity: SessionIdentity,
  key: string,
  familyId: string,
  input: unknown,
): Promise<{ response: ApiMutationResponse; replayed: boolean; after: AfterCommit }> {
  const parsed = AskCare.safeParse(input);
  if (!parsed.success) throw new ApiIdempotencyError("invalid");
  if (deps.config.care !== true || !UUID.test(familyId)) {
    throw new VelaError("not_found", "Family not found");
  }
  const herId = parsed.data.member_id.toLowerCase();
  const now = deps.clock.now();
  const after = nothingAfterCommit();
  const result = await runApiMutation(
    deps,
    identity,
    { key, operation: "care.ask:v1", familyId, input: { family_id: familyId, member_id: herId } },
    {
      authorize: async (tx) => {
        const access = await authorizeFamilyAccess(tx, identity, familyId);
        if (access.kind !== "granted") throw new VelaError("not_found", "Family not found");
      },
      mutate: async (tx) => {
        const access = await authorizeFamilyAccess(tx, identity, familyId);
        if (access.kind !== "granted") throw new VelaError("not_found", "Family not found");
        const [her] = await tx
          .select()
          .from(members)
          .where(and(eq(members.id, herId), eq(members.familyId, access.access.familyId)))
          .for("update");
        const kept = (await keptLightMembersOfFamily(tx, access.access.familyId)).map((m) => m.id);
        if (
          her === undefined ||
          her.id === access.access.memberId ||
          !kept.includes(her.id) ||
          her.leftAt !== null ||
          her.status !== "active"
        ) {
          throw new VelaError("not_found", "Member not found");
        }
        const state = await careConsentStateOf(tx, her);
        if (!canAskNow(state, her, now)) throw new ApiIdempotencyError("conflict");
        const link = await channelLinkOfMember(tx, her.id, MESSENGER);
        if (link === null || link.blockedAt !== null) {
          throw new VelaError("not_found", "Member not found");
        }
        const [asker] = await tx
          .select()
          .from(members)
          .where(eq(members.id, access.access.memberId));
        const [family] = await tx.select().from(families).where(eq(families.id, her.familyId));
        if (family === undefined) throw new VelaError("not_found", "Family not found");
        const lang = her.language;
        const params = { address: nameOf(her), organiser: asker?.displayName ?? family.name };
        const request = {
          kind: "consent" as const,
          idempotencyKey: outboundKey("consent", {
            conversationId: link.externalId,
            suffix: `care_ask:${her.id}:${now.getTime()}`,
          }),
          memberId: her.id,
          channel: link.channel,
          conversationId: link.externalId,
          lang,
          consentTextVersion: CARE_CONSENT_VERSION,
          text: fitMessageText(t(lang, "care.ask", params)),
          buttons: [
            [
              {
                id: encodeButton({ type: "care_permission", memberId: her.id, accept: true }),
                label: t(lang, "care.yes"),
              },
              {
                id: encodeButton({ type: "care_permission", memberId: her.id, accept: false }),
                label: t(lang, "care.not_now"),
              },
            ],
          ],
        };
        const written = await insertOutbound(deps, tx, request);
        if ("outboundId" in written) after.outboundIds.push(written.outboundId);
        await tx
          .update(members)
          .set({ careAskedAt: now, careAskedBy: access.access.memberId })
          .where(eq(members.id, her.id));
        return { status: 200, body: { member_id: her.id, state: "asked" } };
      },
    },
  );
  return { ...result, after: result.replayed ? nothingAfterCommit() : after };
}

/**
 * Her "Yes" or "Not now" under the care question: only she, from her own chat, while she is an
 * active member. A yes records `consent.care_noticing@1` with the evidence of the message she
 * tapped; a no records her no. A second tap after an answer to the same question changes nothing.
 */
export async function handleCarePermissionButton(
  deps: Deps,
  event: InboundEvent,
  action: { memberId: string; accept: boolean },
): Promise<void> {
  const adapter = deps.channels.get(event.channel);
  await adapter.acknowledgeButton(event);
  const sender = await memberByChannelUser(deps.db, event.channel, event.sender.externalUserId);
  if (
    sender === null ||
    sender.member.id !== action.memberId ||
    event.conversation.kind !== "private" ||
    sender.family.deletedAt !== null
  ) {
    deps.logger.info("care_permission_ignored", { reason: "sender" });
    return;
  }
  const now = deps.clock.now();
  const recorded = await deps.db.transaction(async (tx: VelaTransaction) => {
    const [her] = await tx
      .select()
      .from(members)
      .where(eq(members.id, action.memberId))
      .for("update");
    if (her === undefined || her.status !== "active" || her.careAskedAt === null) return null;
    const [answered] = await tx
      .select({ id: consents.id })
      .from(consents)
      .where(
        and(
          eq(consents.memberId, her.id),
          eq(consents.kind, "care_noticing"),
          gte(consents.givenAt, her.careAskedAt),
        ),
      )
      .limit(1);
    if (answered !== undefined) return null;
    const asker = await askerNameOf(tx, her);
    const params = { address: nameOf(her), organiser: asker };
    await tx.insert(consents).values({
      memberId: her.id,
      subjectRef: `member:${her.id}`,
      kind: "care_noticing",
      answer: action.accept ? "yes" : "no",
      textVersion: CARE_CONSENT_VERSION,
      lang: her.language,
      channel: event.channel,
      givenAt: now,
      evidence: await chatConsentEvidence({
        chatId: event.conversation.externalId,
        messageId: event.messageId,
        lang: her.language,
        key: "care.ask",
        params,
      }),
    });
    await recordEvent(
      tx,
      {
        name: action.accept ? "consent_given" : "consent_declined",
        familyId: her.familyId,
        memberId: her.id,
        surface: event.channel,
        props: { kind: "care_noticing", text_version: CARE_CONSENT_VERSION },
      },
      now,
    );
    return { lang: her.language, params };
  });
  if (recorded === null) {
    deps.logger.info("care_permission_ignored", { reason: "answered" });
    return;
  }
  const reply: MessageKey = action.accept ? "care.yes_done" : "care.no_done";
  if (event.messageId !== undefined) {
    const asked = t(recorded.lang, "care.ask", recorded.params);
    const chosen = t(recorded.lang, action.accept ? "care.yes" : "care.not_now");
    await adapter.closeButtons(
      event.conversation.externalId,
      event.messageId,
      `${asked}\n\n${chosen}`,
      asked.length,
    );
  }
  await sendToHer(
    deps,
    event,
    recorded.lang,
    `care_permission:${action.memberId}:${now.getTime()}`,
    reply,
  );
  deps.logger.info("care_permission", { accept: action.accept });
}

/** Who the care question named as asking: the member who asked, else the family's name. */
async function askerNameOf(db: Queryable, her: Member): Promise<string> {
  const [asker] =
    her.careAskedBy === null
      ? []
      : await db.select().from(members).where(eq(members.id, her.careAskedBy));
  if (asker !== undefined) return asker.displayName;
  const [family] = await db.select().from(families).where(eq(families.id, her.familyId));
  return family?.name ?? "";
}

async function sendToHer(
  deps: Deps,
  event: InboundEvent,
  lang: Lang,
  suffix: string,
  key: MessageKey,
): Promise<void> {
  try {
    await deps.channels.get(event.channel).send({
      kind: "system",
      idempotencyKey: outboundKey("system", {
        conversationId: event.conversation.externalId,
        suffix,
      }),
      lang,
      to: { channel: event.channel, conversationId: event.conversation.externalId },
      text: t(lang, key),
    });
  } catch (error) {
    deps.logger.warn("care_reply_failed", { error: errorLabel(error) });
  }
}

/**
 * Her "stop noticing" (a plain-word command, ADR-63): her care yes is withdrawn and every need not
 * yet taken care of is deleted with her words. What her family already did stays in their list
 * until it expires. Returns whether anything changed.
 */
export async function careOff(tx: VelaTransaction, memberId: string, at: Date): Promise<boolean> {
  const withdrawn = await tx
    .update(consents)
    .set({ withdrawnAt: at })
    .where(
      and(
        eq(consents.memberId, memberId),
        eq(consents.kind, "care_noticing"),
        eq(consents.answer, "yes"),
        isNull(consents.withdrawnAt),
      ),
    )
    .returning({ id: consents.id });
  const removed = await tx
    .delete(careNeeds)
    .where(and(eq(careNeeds.memberId, memberId), inArray(careNeeds.status, [...UNTAKEN])))
    .returning({ id: careNeeds.id });
  return withdrawn.length > 0 || removed.length > 0;
}

/**
 * Her "No need" under her child's warm line: the need is hers to take back. Its words are removed
 * at once; the family sees only that she said there is no need. Only she, from her own chat.
 */
export async function handleCareNoNeedButton(
  deps: Deps,
  event: InboundEvent,
  action: { needId: string },
): Promise<void> {
  const adapter = deps.channels.get(event.channel);
  await adapter.acknowledgeButton(event);
  const sender = await memberByChannelUser(deps.db, event.channel, event.sender.externalUserId);
  if (sender === null || event.conversation.kind !== "private") {
    deps.logger.info("care_no_need_ignored", { reason: "sender" });
    return;
  }
  const now = deps.clock.now();
  const declined = await deps.db.transaction(async (tx) => {
    const [need] = await tx
      .select()
      .from(careNeeds)
      .where(eq(careNeeds.id, action.needId))
      .for("update");
    if (need === undefined || need.memberId !== sender.member.id || need.status === "declined") {
      return null;
    }
    await tx
      .update(careNeeds)
      .set({ status: "declined", quote: null, line: null, item: null, handledAt: now })
      .where(eq(careNeeds.id, need.id));
    await recordEvent(
      tx,
      {
        name: "care_need_action",
        familyId: need.familyId,
        memberId: need.memberId,
        props: { kind: need.kind, action: "declined" },
      },
      now,
    );
    return need;
  });
  if (declined === null) {
    deps.logger.info("care_no_need_ignored", { reason: "need" });
    return;
  }
  if (event.messageId !== undefined) {
    await adapter.closeButtons(event.conversation.externalId, event.messageId);
  }
  await sendToHer(
    deps,
    event,
    sender.member.language,
    `care_no_need:${declined.id}`,
    "care.no_need_done",
  );
  deps.logger.info("care_no_need", { kind: declined.kind });
}

// The family's card ---------------------------------------------------------------------------------

/** Her warm line, in her language, for a need someone took care of. No link, no price, ever. */
export function careThanksLine(lang: Lang, kind: CareKind, item: string | null): string {
  if (kind === "groceries") {
    return item === null || item.trim() === ""
      ? t(lang, "care.thanks.groceries_plain")
      : t(lang, "care.thanks.groceries", { item: item.trim() });
  }
  const keys: Record<Exclude<CareKind, "groceries">, MessageKey> = {
    meal: "care.thanks.meal",
    home_repair: "care.thanks.home_repair",
    ride: "care.thanks.ride",
    pickup: "care.thanks.pickup",
    bill: "care.thanks.bill",
  };
  return t(lang, keys[kind]);
}

/**
 * The family's care (`GET /v1/families/:familyId/care`), for any live member: her state for each
 * kept-light member, the open needs (a need someone passed to a sibling is not shown back to them),
 * and what was taken care of while the words last. Never to her: the caller's own needs are never
 * listed. Null for anyone not a live member, or where Care is off.
 */
export async function loadApiCare(
  deps: { db: Queryable; config: Pick<Deps["config"], "care"> },
  identity: SessionIdentity,
  familyId: string,
  now: Date,
): Promise<ApiCare | null> {
  if (deps.config.care !== true || !UUID.test(familyId)) return null;
  const found = await authorizeFamilyAccess(deps.db, identity, familyId);
  if (found.kind !== "granted") return null;
  const viewerId = found.access.memberId;
  const [family] = await deps.db.select().from(families).where(eq(families.id, familyId));
  if (family === undefined) return null;
  const everyone = await deps.db
    .select()
    .from(members)
    .where(eq(members.familyId, found.access.familyId));
  const byId = new Map(everyone.map((member) => [member.id, member]));
  const viewer = byId.get(viewerId);
  const kept = (await keptLightMembersOfFamily(deps.db, found.access.familyId)).filter(
    (her) => her.id !== viewerId && her.leftAt === null,
  );
  const parents: ApiCareParent[] = [];
  for (const her of kept) {
    const state = await careConsentStateOf(deps.db, her);
    parents.push({
      member_id: her.id,
      name: nameOf(her),
      state,
      can_ask: canAskNow(state, her, now) && state !== "no",
    });
  }
  const rows = await deps.db
    .select()
    .from(careNeeds)
    .where(
      and(
        eq(careNeeds.familyId, found.access.familyId),
        ne(careNeeds.memberId, viewerId),
        gt(careNeeds.expiresAt, now),
        inArray(careNeeds.status, [...WAITING, ...ENDED]),
      ),
    )
    .orderBy(desc(careNeeds.createdAt), desc(careNeeds.id));
  const viewerName = viewer?.displayName ?? "";
  const needs: ApiCareNeed[] = [];
  const done: ApiCareDone[] = [];
  for (const row of rows) {
    const her = byId.get(row.memberId);
    if (her === undefined || her.leftAt !== null) continue;
    if (WAITING.includes(row.status)) {
      if (row.status === "passed" && row.passedBy === viewerId) continue;
      if (row.line === null || row.quote === null) continue;
      needs.push({
        id: row.id,
        about_member_id: her.id,
        about_name: nameOf(her),
        kind: row.kind,
        line: row.line,
        quote: row.quote,
        noticed_at: row.createdAt.toISOString(),
        passed_by_name:
          row.passedBy === null ? null : (byId.get(row.passedBy)?.displayName ?? null),
        opened_shop: row.openedBy === viewerId ? row.openedShop : null,
        shops: careShopLinks(family.country, row.kind, row.item),
        thanks_preview: inAskersWords(
          "telegram",
          her.language,
          careThanksLine(her.language, row.kind, row.item),
          { id: viewerId, displayName: viewerName },
        ).text,
      });
    } else if (row.handledAt !== null) {
      done.push({
        id: row.id,
        about_name: nameOf(her),
        kind: row.kind,
        line: row.status === "declined" ? null : row.line,
        status: row.status as ApiCareDone["status"],
        by_name: row.handledBy === null ? null : (byId.get(row.handledBy)?.displayName ?? null),
        at: row.handledAt.toISOString(),
      });
    }
  }
  return { parents, needs, done: done.slice(0, 10) };
}

/**
 * A family member's tap on a care card (`POST /v1/care/:needId/actions`): open a shop (recorded so
 * the card offers "Done, tell her"), done (she gets a warm line in the caller's name), I'll call,
 * a sibling will do it, or not needed. Only a live member of her family who is not her, on a need
 * still waiting; 404 for anything else, 409 once someone else ended it.
 */
export async function actOnCareNeed(
  deps: Pick<Deps, "db" | "clock"> & { config: Pick<Deps["config"], "care"> },
  identity: SessionIdentity,
  key: string,
  needId: string,
  input: unknown,
): Promise<{ response: ApiMutationResponse; replayed: boolean; after: AfterCommit }> {
  const parsed = CareActionSchema.safeParse(input);
  if (!parsed.success) throw new ApiIdempotencyError("invalid");
  if (deps.config.care !== true || !UUID.test(needId)) {
    throw new VelaError("not_found", "Need not found");
  }
  const id = needId.toLowerCase();
  const [found] = await deps.db
    .select({ familyId: careNeeds.familyId })
    .from(careNeeds)
    .where(eq(careNeeds.id, id))
    .limit(1);
  const now = deps.clock.now();
  const lockNeed = async (tx: Queryable) => {
    if (found === undefined) throw new VelaError("not_found", "Need not found");
    const access = await authorizeFamilyAccess(tx, identity, found.familyId);
    if (access.kind !== "granted") throw new VelaError("not_found", "Need not found");
    const [need] = await tx
      .select()
      .from(careNeeds)
      .where(eq(careNeeds.id, id))
      .for("update")
      .limit(1);
    if (
      need === undefined ||
      need.memberId === access.access.memberId ||
      need.status === "review" ||
      need.status === "dropped" ||
      need.expiresAt.getTime() <= now.getTime()
    ) {
      throw new VelaError("not_found", "Need not found");
    }
    return { need, actorId: access.access.memberId };
  };
  const after = nothingAfterCommit();
  const result = await runApiMutation(
    deps,
    identity,
    {
      key,
      operation: "care.action:v1",
      input: { need_id: id, ...parsed.data },
      ...(found === undefined ? {} : { familyId: found.familyId }),
    },
    {
      authorize: async (tx) => {
        await lockNeed(tx);
      },
      mutate: async (tx) => {
        const { need, actorId } = await lockNeed(tx);
        if (!WAITING.includes(need.status)) throw new ApiIdempotencyError("conflict");
        if (need.status === "passed" && need.passedBy === actorId) {
          throw new VelaError("not_found", "Need not found");
        }
        const next = await applyAction(deps, tx, need, actorId, parsed.data, now);
        if (next.outboundId !== null) after.outboundIds.push(next.outboundId);
        await recordEvent(
          tx,
          {
            name: "care_need_action",
            familyId: need.familyId,
            memberId: need.memberId,
            props: {
              kind: need.kind,
              action: parsed.data.action,
              shop: parsed.data.shop ?? null,
            },
          },
          now,
        );
        return { status: 200, body: { id: need.id, status: next.status } };
      },
    },
  );
  return { ...result, after: result.replayed ? nothingAfterCommit() : after };
}

async function applyAction(
  deps: Pick<Deps, "clock">,
  tx: Queryable,
  need: CareNeed,
  actorId: string,
  input: CareActionInput,
  now: Date,
): Promise<{
  status: CareStatus;
  outboundId: string | null;
}> {
  switch (input.action) {
    case "shop":
      await tx
        .update(careNeeds)
        .set({ openedShop: input.shop ?? null, openedBy: actorId })
        .where(eq(careNeeds.id, need.id));
      return { status: need.status, outboundId: null };
    case "sibling":
      await tx
        .update(careNeeds)
        .set({ status: "passed", passedBy: actorId })
        .where(eq(careNeeds.id, need.id));
      return { status: "passed", outboundId: null };
    case "call":
    case "not_needed": {
      const status = input.action === "call" ? "calling" : "not_needed";
      await tx
        .update(careNeeds)
        .set({ status, handledBy: actorId, handledAt: now })
        .where(eq(careNeeds.id, need.id));
      return { status, outboundId: null };
    }
    case "done": {
      await tx
        .update(careNeeds)
        .set({ status: "done", handledBy: actorId, handledAt: now })
        .where(eq(careNeeds.id, need.id));
      return { status: "done", outboundId: await warmLine(deps, tx, need, actorId) };
    }
  }
}

/** Her warm line in the actor's name, to her own messenger, with her "No need" under it. */
async function warmLine(
  deps: Pick<Deps, "clock">,
  tx: Queryable,
  need: CareNeed,
  actorId: string,
): Promise<string | null> {
  const [her] = await tx.select().from(members).where(eq(members.id, need.memberId));
  const [actor] = await tx.select().from(members).where(eq(members.id, actorId));
  if (her === undefined || actor === undefined || her.status !== "active") return null;
  const link = await channelLinkOfMember(tx, her.id, MESSENGER);
  if (link === null || link.blockedAt !== null) return null;
  const lang = her.language;
  const words = inAskersWords(link.channel, lang, careThanksLine(lang, need.kind, need.item), {
    id: actor.id,
    displayName: actor.displayName,
  });
  const request = {
    kind: "system" as const,
    idempotencyKey: outboundKey("system", {
      conversationId: link.externalId,
      suffix: `care_thanks:${need.id}`,
    }),
    memberId: her.id,
    actorId: actor.id,
    channel: link.channel,
    conversationId: link.externalId,
    lang,
    text: fitMessageText(words.text),
    ...(words.from === undefined ? {} : { from: words.from }),
    buttons: [
      [
        {
          id: encodeButton({ type: "care_no_need", needId: need.id }),
          label: t(lang, "care.no_need"),
        },
      ],
    ],
  };
  const written = await insertOutbound(deps, tx, request);
  return "outboundId" in written ? written.outboundId : null;
}

// The founder's review ------------------------------------------------------------------------------

/** One need waiting for the founder, with the answer it came from. */
export interface CareReviewItem {
  id: string;
  familyId: string;
  familyName: string;
  aboutName: string;
  kind: CareKind;
  quote: string;
  line: string;
  item: string | null;
  answerWords: string;
  noticedAt: Date;
}

/** The founder's queue: every need waiting for review, oldest first. */
export async function loadCareQueue(deps: Pick<Deps, "db">, now: Date): Promise<CareReviewItem[]> {
  const rows = await deps.db
    .select({ need: careNeeds, answer: answers, her: members, family: families })
    .from(careNeeds)
    .innerJoin(answers, eq(answers.id, careNeeds.answerId))
    .innerJoin(members, eq(members.id, careNeeds.memberId))
    .innerJoin(families, eq(families.id, careNeeds.familyId))
    .where(
      and(eq(careNeeds.status, "review"), gt(careNeeds.expiresAt, now), isNull(families.deletedAt)),
    )
    .orderBy(careNeeds.createdAt, careNeeds.id);
  return rows.map(({ need, answer, her, family }) => ({
    id: need.id,
    familyId: family.id,
    familyName: family.name,
    aboutName: nameOf(her),
    kind: need.kind,
    quote: need.quote ?? "",
    line: need.line ?? "",
    item: need.item,
    answerWords: sourceWords(answer)?.text ?? "",
    noticedAt: need.createdAt,
  }));
}

export type CareReviewResult = "approved" | "dropped" | "not_found";

/** The founder's decision on one need: approve with the line (and item) the family will see, or drop. */
export type CareDecision =
  | { approve: true; line: string; item: string | null }
  | { approve: false; reason: CareDropReason };

/**
 * The founder approves a need (optionally with a corrected line and item) or drops it with a
 * reason. Either is logged in `admin_access_log` and counted, without words, as an event.
 */
export async function reviewCareNeed(
  deps: Pick<Deps, "db" | "clock">,
  admin: string,
  needId: string,
  decision: CareDecision,
): Promise<CareReviewResult> {
  if (!UUID.test(needId)) return "not_found";
  const now = deps.clock.now();
  return deps.db.transaction(async (tx) => {
    const [need] = await tx
      .select()
      .from(careNeeds)
      .where(and(eq(careNeeds.id, needId.toLowerCase()), eq(careNeeds.status, "review")))
      .for("update");
    if (need === undefined) return "not_found";
    let edited = false;
    if (decision.approve) {
      const line = decision.line.trim();
      const item = decision.item?.trim() || null;
      if (line.length === 0 || line.length > 120 || NO_LINKS_OR_MONEY.test(line)) {
        return "not_found";
      }
      edited = line !== need.line || item !== need.item;
      await tx
        .update(careNeeds)
        .set({ status: "open", line, item, edited, reviewedAt: now })
        .where(eq(careNeeds.id, need.id));
    } else {
      await tx
        .update(careNeeds)
        .set({
          status: "dropped",
          dropReason: decision.reason,
          reviewedAt: now,
          quote: null,
          line: null,
          item: null,
        })
        .where(eq(careNeeds.id, need.id));
    }
    await tx.insert(adminAccessLog).values({
      admin,
      familyId: need.familyId,
      memberId: need.memberId,
      action: decision.approve ? "care_approve" : "care_drop",
      what: `care_need:${need.id}:${need.kind}`,
      at: now,
    });
    await recordEvent(
      tx,
      {
        name: "care_need_reviewed",
        familyId: need.familyId,
        memberId: need.memberId,
        props: {
          kind: need.kind,
          outcome: decision.approve ? (edited ? "edited" : "approved") : "dropped",
          reason: decision.approve ? null : decision.reason,
        },
      },
      now,
    );
    return decision.approve ? "approved" : "dropped";
  });
}

/** Retention: needs whose words have aged out go, whatever their status. */
export async function deleteExpiredCareNeeds(db: Queryable, now: Date): Promise<number> {
  const deleted = await db
    .delete(careNeeds)
    .where(lte(careNeeds.expiresAt, now))
    .returning({ id: careNeeds.id });
  return deleted.length;
}
