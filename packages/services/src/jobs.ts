import { morningTimeOn } from "./morning-time.ts";
/**
 * The scheduled jobs beyond one member's morning (flows §3.14, §3.15): the weekly read draft, the
 * nightly metrics rollup, and retention. The weekly read's counts are numbers services compute and
 * store; the model is given only the days she answered and writes lines and a suggestion, and the
 * founder is told there is a draft with a link and nothing else. Retention implements the pilot
 * data map rule by rule and reports a count per rule, so the nightly run is auditable.
 */

import { type AiCallRecord, isAiOff, type Mentions, SAFE_DEFAULTS, type WeeklyDay } from "@vela/ai";
import type { AnswerForm, AnswerKind, LocalDate, LocalTime } from "@vela/contracts";
import { t } from "@vela/copy";
import {
  addDays,
  detectWeeklyPatterns,
  lateLatencyMinutes,
  localDateOf,
  localTimeOf,
  minutesBetween,
  outboundKey,
  PATTERNS,
  type PatternDay,
  quietAfterMinutes,
  TUNING,
  weekdayOf,
  zonedInstant,
} from "@vela/core";
import {
  accountLinkChallenges,
  aiCalls,
  answers,
  apiRequestReceipts,
  awayPeriods,
  bookEntries,
  chips,
  consents,
  deletions,
  type Exchange,
  events,
  exchanges,
  families,
  invites,
  type Media,
  type Member,
  media,
  members,
  memoryFacts,
  memoryKeeps,
  memorySharingPresentations,
  messageRefs,
  metricsDaily,
  nearbyContacts,
  onboardingSessions,
  outbound,
  pushTickets,
  questionProfiles,
  quietEvents,
  recipes,
  reminders,
  replies,
  stories,
  suggestions,
  type Translation,
  translations,
  users,
  weeklyReads,
  weeklySupportPresentations,
  weeklySupportSelections,
} from "@vela/db";
import {
  and,
  asc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import {
  ADMIN_CHANNEL,
  ADMIN_LANG,
  adminLink,
  type DeliveredWeeklyRead,
  deliverWeeklyRead,
  translateForHer,
  weeklyReadSentEvent,
} from "./admin.ts";
import { deleteExpiredCareNeeds } from "./care.ts";
import { deleteOldDeadLetters, lockDeadLetters, scrubDeadLetters } from "./dead-letters.ts";
import type { Deps } from "./deps.ts";
import { recordEvent } from "./events.ts";
import { medianTimeAround } from "./format.ts";
import { enqueueOutbound } from "./gateway.ts";
import { INVITE_DAYS } from "./invites.ts";
import { sweepInboundMediaOrphans } from "./media-orphans.ts";
import { deleteContact } from "./nearby-consent.ts";
import { keepBoxPhotosStored, releaseBoxPhotosOfLeavers } from "./photo-box.ts";
import { pilotFamilyAllowed } from "./pilot-admission.ts";
import { forgetFamilySubjects, forgetMembersWithTheirContacts, recordDeletion } from "./proofs.ts";
import {
  activeAppOrganiserIds,
  activeOrganisersWithLinks,
  dayAnsweredAt,
  familyById,
  hasHealthWordsConsent,
  MESSENGER,
  memberById,
  type Queryable,
  recentAnsweredDays,
} from "./repo.ts";
import { deleteExpiredMemoryCandidates } from "./rich-memories.ts";
import { keptInsight, loadInsightWeek } from "./weekly-insight.ts";

const DAYS_IN_WEEK = 7;
const RETENTION_DAYS = 30;
const RETENTION_MONTHS = 24;
/**
 * Consent and deletion proofs are kept this many calendar years once they no longer permit anything
 * (L5): long enough to answer a question about what someone agreed to or what was deleted.
 */
const PROOF_RETENTION_YEARS = 5;
const DAY_MS = 86_400_000;
/** Push (ADR-34): a ticket Expo gave is kept this long at most; its receipt is gone after one. */
export const PUSH_TICKET_RETENTION_DAYS = 2;
/**
 * The `prompt_version` of a weekly read drafted while AI was off: no prompt wrote it, and prompt
 * versions are compared by what they wrote.
 */
const DRAFTED_WITH_AI_OFF = "ai_off";

export interface AiCallLog {
  familyId: string | null;
  memberId: string | null;
  record: AiCallRecord;
  /** What the call was about, as ids; inputs are referenced, never copied. */
  inputRef: Record<string, unknown>;
  /** The call's output when it succeeded; retention clears it after 30 days. */
  output: unknown;
  at: Date;
}

/** Every AI call is logged (flows §3.10), inside the caller's transaction when it has one. */
export async function recordAiCall(db: Queryable, log: AiCallLog): Promise<void> {
  const { record } = log;
  await db.insert(aiCalls).values({
    familyId: log.familyId,
    memberId: log.memberId,
    call: record.call,
    promptVersion: record.promptVersion,
    model: record.model,
    inputRef: log.inputRef,
    output: record.ok ? log.output : null,
    ok: record.ok,
    tokensIn: record.tokensIn,
    tokensOut: record.tokensOut,
    tokensCached: record.tokensCached,
    latencyMs: record.latencyMs,
    costUsd: record.costUsd,
    at: log.at,
  });
}

// weekly read ----------------------------------------------------------------------------------

/** The local dates from `from` to `to` inclusive. */
function datesBetween(from: LocalDate, to: LocalDate): LocalDate[] {
  const dates: LocalDate[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    dates.push(date);
  }
  return dates;
}

interface AnswerOnDay {
  receivedAt: Date;
  exchangeId: string;
  kind: string;
  summary: string | null;
  mentions: Record<string, unknown>;
  voiceMs: number | null;
  /** Words in her written answer or voice transcript; null for an answer without words. */
  words: number | null;
}

/**
 * Words in her own text, for comparing her answers with her own earlier ones (ADR-46): a run of
 * letters or digits is a word, and so is each Chinese character, which Chinese writes without spaces.
 */
const WORD = /\p{Script=Han}|[\p{L}\p{N}]+/gu;

export function wordsIn(text: string): number {
  return text.match(WORD)?.length ?? 0;
}

function answerWords(kind: string, payload: unknown, transcript: string | null): number | null {
  const text =
    kind === "voice"
      ? transcript
      : kind === "text" && typeof payload === "object" && payload !== null && "text" in payload
        ? (payload as { text: unknown }).text
        : null;
  if (typeof text !== "string") {
    return null;
  }
  const words = wordsIn(text);
  return words === 0 ? null : words;
}

export interface WeekDay {
  date: LocalDate;
  exchange: Exchange | null;
  askerName: string | null;
  /** When she answered, by the rule of flows §3.9: the exchange's answer or her first message that day. */
  answeredAt: Date | null;
  /** The answers attached to the day's exchange, oldest first. */
  answers: AnswerOnDay[];
}

/**
 * Her days between two dates: each date's exchange, its asker, the answers attached to it, and when
 * the day counts as answered. An answer she sent on a date before that date's arrival attaches to the
 * previous exchange and still counts for the date it was sent on (flows §3.9). The weekly read in the
 * app (`api-weekly-read.ts`) reads her seven days with it, so they count as the draft counted them.
 */
export async function loadWeekDays(
  db: Queryable,
  member: Member,
  from: LocalDate,
  to: LocalDate,
): Promise<WeekDay[]> {
  const rows = await db
    .select({ exchange: exchanges, askerName: members.displayName })
    .from(exchanges)
    .leftJoin(members, eq(members.id, exchanges.askerId))
    .where(
      and(
        eq(exchanges.recipientId, member.id),
        gte(exchanges.scheduledFor, from),
        lte(exchanges.scheduledFor, to),
        ne(exchanges.state, "withdrawn"),
      ),
    );
  const byDate = new Map(rows.map((row) => [row.exchange.scheduledFor, row]));
  const exchangeIds = rows.map((row) => row.exchange.id);
  const answerRows = await db
    .select({
      receivedAt: answers.receivedAt,
      exchangeId: answers.exchangeId,
      kind: answers.kind,
      summary: answers.summary,
      mentions: answers.mentions,
      voiceMs: media.durationMs,
      payload: answers.payload,
      transcript: answers.transcript,
    })
    .from(answers)
    .leftJoin(media, eq(media.id, answers.mediaId))
    .where(
      and(
        eq(answers.memberId, member.id),
        or(
          exchangeIds.length === 0 ? sql`false` : inArray(answers.exchangeId, exchangeIds),
          and(
            gte(answers.receivedAt, zonedInstant(from, "00:00", member.tz)),
            lt(answers.receivedAt, zonedInstant(addDays(to, 1), "00:00", member.tz)),
          ),
        ),
      ),
    )
    .orderBy(asc(answers.receivedAt), asc(answers.id));
  const firstOnDate = new Map<LocalDate, Date>();
  for (const row of answerRows) {
    const date = localDateOf(row.receivedAt, member.tz);
    if (!firstOnDate.has(date)) {
      firstOnDate.set(date, row.receivedAt);
    }
  }
  return datesBetween(from, to).map((date) => {
    const row = byDate.get(date);
    const exchange = row?.exchange ?? null;
    return {
      date,
      exchange,
      askerName: row?.askerName ?? null,
      answeredAt: dayAnsweredAt(exchange?.answeredAt ?? null, firstOnDate.get(date) ?? null),
      answers:
        exchange === null
          ? []
          : answerRows
              .filter((answer) => answer.exchangeId === exchange.id)
              .map((answer) => ({
                receivedAt: answer.receivedAt,
                exchangeId: answer.exchangeId,
                kind: answer.kind,
                summary: answer.summary,
                mentions: answer.mentions,
                voiceMs: answer.kind === "voice" ? answer.voiceMs : null,
                words: answerWords(answer.kind, answer.payload, answer.transcript),
              })),
    };
  });
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) {
    return null;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle] ?? 0;
  return sorted.length % 2 === 1 ? upper : Math.round(((sorted[middle - 1] ?? upper) + upper) / 2);
}

/**
 * When she usually answered that week: the median wall-clock time of her answered days, around her
 * arrival time, so a week of answers on both sides of midnight reads as near midnight.
 */
function usualTimeOf(
  days: readonly WeekDay[],
  member: Pick<Member, "tz" | "arrivalTime">,
): LocalTime | null {
  const answered = days.flatMap((day) => (day.answeredAt === null ? [] : [day.answeredAt]));
  return medianTimeAround(answered, member.tz, member.arrivalTime);
}

/**
 * The mention lists a week's topics are drawn from. Never `health`: topics are stored in
 * `weekly_reads.stats`, kept while the family uses Vela, and health words are kept only 30 days and
 * only under a yes she can withdraw (ADR-27). A list is named here to count, so a new kind of mention
 * stays out until someone decides it may be kept that long.
 */
const TOPIC_MENTIONS = ["people", "places", "plans", "dates"] as const satisfies readonly Exclude<
  keyof Mentions,
  "health"
>[];

/**
 * What the week's patterns read of her mentions: who and where and what she plans, never dates,
 * which say when rather than what, and never health (ADR-46).
 */
const PATTERN_MENTIONS = [
  "people",
  "places",
  "plans",
] as const satisfies readonly (typeof TOPIC_MENTIONS)[number][];

/** Things she mentioned on two or more days, in her words, at most ten; never her health words. */
function repeatedMentions(days: readonly WeekDay[]): string[] {
  const datesByMention = new Map<string, { text: string; dates: Set<LocalDate> }>();
  for (const day of days) {
    for (const answer of day.answers) {
      for (const list of TOPIC_MENTIONS.map((kind) => answer.mentions[kind])) {
        if (!Array.isArray(list)) {
          continue;
        }
        for (const item of list) {
          if (typeof item !== "string" || item.trim().length === 0) {
            continue;
          }
          const key = item.trim().toLowerCase();
          const entry = datesByMention.get(key) ?? { text: item.trim(), dates: new Set() };
          entry.dates.add(day.date);
          datesByMention.set(key, entry);
        }
      }
    }
  }
  return [...datesByMention.values()]
    .filter((entry) => entry.dates.size >= 2)
    .map((entry) => entry.text.slice(0, 120))
    .slice(0, 10);
}

/** How an answer kind reads as a form of answer; `other` (a video, a document) is none of them. */
const FORM_OF: Readonly<Partial<Record<AnswerKind, AnswerForm>>> = {
  voice: "voice",
  text: "words",
  photo: "photos",
  heart: "taps",
  fine: "taps",
  chip: "taps",
  vote: "taps",
  photo_pick: "taps",
  sticker: "taps",
};

/**
 * One of her days as `detectWeeklyPatterns` reads it: when she answered, how, how long, what she
 * mentioned (never her health words), who asked, and what the family sent back to her answer.
 */
function patternDayOf(
  day: WeekDay,
  timeZone: string,
  familyReplies: ReadonlyMap<string, number>,
  awayOn: (date: LocalDate) => boolean,
): PatternDay {
  const exchange = day.exchange;
  const answeredAt = day.answeredAt;
  const forms = new Set(
    day.answers.flatMap((answer) => {
      const form = FORM_OF[answer.kind as AnswerKind];
      return form === undefined ? [] : [form];
    }),
  );
  const words = day.answers.flatMap((answer) => (answer.words === null ? [] : [answer.words]));
  const voiceMs = day.answers.find((answer) => answer.voiceMs !== null)?.voiceMs ?? null;
  return {
    date: day.date,
    delivered: exchange?.deliveredAt != null,
    away: awayOn(day.date),
    answerMinute:
      answeredAt === null
        ? null
        : minutesBetween(zonedInstant(day.date, "00:00", timeZone), answeredAt),
    afterSecond:
      answeredAt !== null &&
      exchange?.repeatedAt != null &&
      answeredAt.getTime() > exchange.repeatedAt.getTime(),
    forms: [...forms],
    words: words.length === 0 ? null : words.reduce((sum, value) => sum + value, 0),
    voiceSeconds: voiceMs === null ? null : voiceMs / 1000,
    mentions: day.answers.flatMap((answer) =>
      PATTERN_MENTIONS.flatMap((kind) => {
        const list = answer.mentions[kind];
        return Array.isArray(list)
          ? list.filter((item): item is string => typeof item === "string")
          : [];
      }),
    ),
    askType: exchange?.type ?? null,
    askerName: exchange === null || exchange.type === "hello" ? null : day.askerName,
    familyReplies: exchange === null ? 0 : (familyReplies.get(exchange.id) ?? 0),
  };
}

/**
 * The family members who take turns asking her and were in the family before the week's end, by
 * name, as the turn prompt picks them (`turnHolders` in arrivals.ts).
 */
async function turnTakerNames(
  db: Queryable,
  member: Member,
  weekEnd: LocalDate,
): Promise<string[]> {
  const rows = await db
    .select({ name: members.displayName })
    .from(members)
    .where(
      and(
        eq(members.familyId, member.familyId),
        ne(members.id, member.id),
        eq(members.status, "active"),
        eq(members.turnsIn, true),
        eq(members.lightOn, false),
        isNull(members.lightConsentedAt),
        isNull(members.leftAt),
        lt(members.createdAt, zonedInstant(addDays(weekEnd, 1), "00:00", member.tz)),
      ),
    );
  return rows.map((row) => row.name);
}

/** Replies and reactions the family sent her, by exchange; replies among the others are left out. */
async function familyRepliesTo(
  db: Queryable,
  member: Member,
  days: readonly WeekDay[],
): Promise<Map<string, number>> {
  const ids = days.flatMap((day) => (day.exchange === null ? [] : [day.exchange.id]));
  if (ids.length === 0) {
    return new Map();
  }
  const rows = await db
    .select({ exchangeId: replies.exchangeId, count: sql<number>`count(*)::int` })
    .from(replies)
    .where(
      and(
        inArray(replies.exchangeId, ids),
        ne(replies.memberId, member.id),
        eq(replies.toRecipient, true),
      ),
    )
    .groupBy(replies.exchangeId);
  return new Map(rows.map((row) => [row.exchangeId, Number(row.count)]));
}

/** Whether she was away on a date, an open-ended away running until it ended or to `through`. */
async function awayCheck(
  db: Queryable,
  member: Member,
  through: LocalDate,
): Promise<(date: LocalDate) => boolean> {
  const rows = await db
    .select({
      fromDate: awayPeriods.fromDate,
      toDate: awayPeriods.toDate,
      endedAt: awayPeriods.endedAt,
    })
    .from(awayPeriods)
    .where(and(eq(awayPeriods.memberId, member.id), lte(awayPeriods.fromDate, through)));
  return (date) =>
    rows.some((period) => {
      const last =
        period.toDate ??
        (period.endedAt === null ? through : localDateOf(period.endedAt, member.tz));
      return period.fromDate <= date && date <= last;
    });
}

function weeklyDayOf(day: WeekDay, answeredAt: Date, timeZone: string): WeeklyDay {
  const summary = day.answers.find((answer) => answer.summary !== null)?.summary ?? null;
  const voiceMs = day.answers.find((answer) => answer.voiceMs !== null)?.voiceMs ?? null;
  return {
    date: day.date,
    answeredAt: localTimeOf(answeredAt, timeZone),
    askerName: day.exchange === null || day.exchange.type === "hello" ? null : day.askerName,
    askType: day.exchange?.type ?? null,
    summary,
    voiceSeconds: voiceMs === null ? null : voiceMs / 1000,
  };
}

/** Sunday, as `weekdayOf` numbers the days. */
const SUNDAY = 0;

/** How far back her weekday rhythm looks: about eight weeks of answered days. */
const WEEKDAY_HISTORY_DAYS = 56;

/**
 * T_quiet from her own rhythm (spec §8): the later of the median answer latency of her last 14
 * answered days plus two hours and her late-day (90th percentile) latency plus one hour, floored at
 * 4 h and capped at 10 h, recomputed every night when her next morning is prepared and with her
 * weekly read (ADR-56), so
 * silence is measured against the person rather than against the six-hour default she starts on.
 * Below 14 answered days `quietAfterMinutes` keeps that default. A day's latency runs from its
 * delivery to the answer the day counts (`recentAnsweredDays`), which is negative for a message
 * sent before the arrival, and a day is a Sunday by its own date.
 *
 * `answer_stats` records what the number was computed from, the Sunday median beside it. The
 * schedule holds one threshold for every day, so the Sunday median is stored rather than applied:
 * spec §8's Sunday and holiday branch needs `ScheduleInput` to carry both, which is core's to give.
 */
export async function tuneQuietAfter(deps: Deps, member: Member): Promise<void> {
  const history = await recentAnsweredDays(deps.db, member, WEEKDAY_HISTORY_DAYS);
  const days = history.slice(0, TUNING.minSamples);
  const latencies = days.map((day) => minutesBetween(day.deliveredAt, day.answeredAt));
  // Her rhythm on each weekday over about eight weeks (ADR-56), so the check-in ladder can follow a
  // day that runs differently from the rest, such as a market morning or a Sunday at church.
  const byWeekday: Record<string, number[]> = {};
  for (const day of history) {
    const key = String(weekdayOf(day.date));
    byWeekday[key] = [...(byWeekday[key] ?? []), minutesBetween(day.deliveredAt, day.answeredAt)];
  }
  const sundays = days.flatMap((day) =>
    weekdayOf(day.date) === SUNDAY ? [minutesBetween(day.deliveredAt, day.answeredAt)] : [],
  );
  const minutes = quietAfterMinutes(latencies);
  await deps.db
    .update(members)
    .set({
      quietAfterMin: minutes,
      answerStats: {
        median_latency_min: median(latencies),
        late_latency_min: lateLatencyMinutes(latencies),
        sunday_median_min: median(sundays),
        n_days: latencies.length,
        by_weekday: Object.fromEntries(
          Object.entries(byWeekday).map(([weekday, values]) => [
            weekday,
            {
              median_latency_min: median(values),
              late_latency_min: lateLatencyMinutes(values),
              n_days: values.length,
            },
          ]),
        ),
        updated_at: deps.clock.now().toISOString(),
      },
    })
    .where(eq(members.id, member.id));
  deps.logger.info("quiet_after_tuned", {
    memberId: member.id,
    minutes,
    days: latencies.length,
  });
}

/**
 * The organisers a week's feedback is drafted for (ADR-48): those the read reaches, on their
 * messenger or in the app, less any who asked the founder for none (`members.weekly_feedback`).
 */
async function feedbackOrganiserIds(db: Queryable, familyId: string): Promise<Set<string>> {
  const reached = new Set([
    ...(await activeOrganisersWithLinks(db, familyId, MESSENGER)).map((o) => o.member.id),
    ...(await activeAppOrganiserIds(db, familyId)),
  ]);
  const off = await db
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.familyId, familyId), eq(members.weeklyFeedback, false)));
  for (const row of off) reached.delete(row.id);
  return reached;
}

/**
 * Drafts the read for the week ending `weekEnd` (a Sunday): the counts into `weekly_reads.stats`,
 * the lines and the suggestion from `ai.weeklyRead` given only the days she answered (its safe
 * default, no lines and a generic suggestion, when the call fails or AI is off), and one
 * content-free note to the founder. T_quiet is retuned in the same weekly pass. A week already
 * drafted is left as it is.
 */
export async function draftWeeklyRead(
  deps: Deps,
  memberId: string,
  weekEnd: LocalDate,
): Promise<void> {
  const member = await memberById(deps.db, memberId);
  const family = member === null ? null : await familyById(deps.db, member.familyId);
  if (
    member === null ||
    family === null ||
    family.deletedAt !== null ||
    member.leftAt !== null ||
    member.status !== "active" ||
    !(await pilotFamilyAllowed(deps.db, deps.config.pilotAdmission, family.id))
  ) {
    deps.logger.warn("weekly_read_context_missing", { memberId, weekEnd });
    return;
  }
  const weekStart = addDays(weekEnd, 1 - DAYS_IN_WEEK);
  const [existing] = await deps.db
    .select({ id: weeklyReads.id })
    .from(weeklyReads)
    .where(and(eq(weeklyReads.memberId, memberId), eq(weeklyReads.weekStart, weekStart)))
    .limit(1);
  if (existing !== undefined) {
    return;
  }
  // A first week counts only the days since her light started (flows §3.14).
  const firstCounted =
    member.lightStartsOn !== null && member.lightStartsOn > weekStart
      ? member.lightStartsOn
      : weekStart;
  if (firstCounted > weekEnd) {
    deps.logger.warn("weekly_read_before_start", { memberId, weekEnd });
    return;
  }
  // Before the model is asked anything, so a week whose draft fails still retunes her threshold.
  await tuneQuietAfter(deps, member);
  const historyStart = addDays(weekStart, -PATTERNS.historyDays);
  const healthPermissions = await deps.db
    .select({ givenAt: consents.givenAt, withdrawnAt: consents.withdrawnAt })
    .from(consents)
    .where(
      and(
        eq(consents.memberId, member.id),
        eq(consents.kind, "health_words"),
        eq(consents.answer, "yes"),
      ),
    );
  const healthAtStart = await hasHealthWordsConsent(deps.db, member.id, deps.clock.now());
  // Old consented summaries can contain health words. After withdrawal, omit their derived
  // text entirely; counts and original family answers remain unaffected.
  const allDays = (await loadWeekDays(deps.db, member, historyStart, weekEnd)).map((day) => ({
    ...day,
    answers: day.answers.map((answer) =>
      healthPermissions.some(
        (permission) => permission.withdrawnAt !== null && permission.givenAt <= answer.receivedAt,
      )
        ? { ...answer, summary: null, mentions: {} }
        : answer,
    ),
  }));
  // Her earlier weeks, never days before her light started, which no morning could have reached.
  const history = allDays.filter(
    (day) =>
      day.date < weekStart && (member.lightStartsOn === null || day.date >= member.lightStartsOn),
  );
  const counted = allDays.filter((day) => day.date >= firstCounted);

  const answered = counted.filter((day) => day.answeredAt !== null);
  const helloMornings = counted.filter((day) => day.exchange?.type === "hello").length;
  const familyAsks = counted.filter(
    (day) => day.exchange !== null && day.exchange.type !== "hello",
  ).length;
  const usualTime = usualTimeOf(counted, {
    ...member,
    arrivalTime: morningTimeOn(member, weekEnd),
  });
  const topics = repeatedMentions(counted);
  const familyReplies = await familyRepliesTo(deps.db, member, allDays);
  const awayOn = await awayCheck(deps.db, member, weekEnd);
  const patterns = detectWeeklyPatterns({
    week: counted.map((day) => patternDayOf(day, member.tz, familyReplies, awayOn)),
    history: history.map((day) => patternDayOf(day, member.tz, familyReplies, awayOn)),
    familyNames: await turnTakerNames(deps.db, member, weekEnd),
  });

  const weeklyInput = {
    lang: family.language,
    elderName: member.displayName,
    weekEnd,
    days: answered.flatMap((day) =>
      day.answeredAt === null ? [] : [weeklyDayOf(day, day.answeredAt, member.tz)],
    ),
    usualAnswerTime: usualTime,
    patterns: patterns.notes,
  };
  const outcome = await deps.ai.weeklyRead(weeklyInput);
  // AI off is not a failure: the draft is the safe default, and nothing is logged as a failed call.
  if (!outcome.ok && !isAiOff(outcome)) {
    deps.logger.warn("weekly_read_draft_failed", { memberId, weekEnd, error: outcome.error });
  }
  // ADR-48: the founder's reading of the week and each organiser's feedback, where switched on.
  const insightWeek =
    deps.config.weeklyInsight === true
      ? await loadInsightWeek(
          deps.db,
          member,
          family,
          weekStart,
          weekEnd,
          // Organisers the read reaches, on their messenger or in the app, who still want feedback.
          await feedbackOrganiserIds(deps.db, family.id),
        )
      : null;
  const insightOutcome =
    insightWeek === null ? null : await deps.ai.weeklyInsight(insightWeek.input);
  if (insightOutcome !== null && !insightOutcome.ok && !isAiOff(insightOutcome)) {
    deps.logger.warn("weekly_insight_draft_failed", {
      memberId,
      weekEnd,
      error: insightOutcome.error,
    });
  }
  const insight =
    insightWeek !== null && insightOutcome !== null && insightOutcome.ok
      ? {
          kept: keptInsight(insightWeek, insightOutcome.value),
          promptVersion: insightOutcome.record.promptVersion,
        }
      : null;
  const now = deps.clock.now();
  const stats = {
    counted_days: counted.length,
    answered_days: answered.length,
    hello_mornings: helloMornings,
    family_asks: familyAsks,
    usual_time: usualTime,
    topics,
    patterns: patterns.notes,
    family_patterns: patterns.family,
  };
  const delivered = await deps.db.transaction(async (tx): Promise<DeliveredWeeklyRead | null> => {
    const [currentFamily] = await tx
      .select()
      .from(families)
      .where(eq(families.id, family.id))
      .for("share");
    const [currentMember] = await tx
      .select()
      .from(members)
      .where(eq(members.id, member.id))
      .for("update");
    if (
      currentFamily === undefined ||
      currentFamily.deletedAt !== null ||
      currentMember === undefined ||
      currentMember.status !== "active" ||
      currentMember.leftAt !== null ||
      !(await pilotFamilyAllowed(tx, deps.config.pilotAdmission, family.id))
    )
      return null;
    const withdrewHealth = healthAtStart && !(await hasHealthWordsConsent(tx, member.id, now));
    const value = withdrewHealth ? SAFE_DEFAULTS.weekly_read(weeklyInput) : outcome.value;
    if (!isAiOff(outcome)) {
      await recordAiCall(tx, {
        familyId: family.id,
        memberId: member.id,
        record: outcome.record,
        inputRef: { member_id: member.id, week_end: weekEnd },
        output: value,
        at: now,
      });
    }
    if (insightOutcome !== null && !isAiOff(insightOutcome)) {
      await recordAiCall(tx, {
        familyId: family.id,
        memberId: member.id,
        record: insightOutcome.record,
        inputRef: { member_id: member.id, week_end: weekEnd },
        // A yes withdrawn while drafting takes the model's words about her week with it.
        output: withdrewHealth ? null : insightOutcome.value,
        at: now,
      });
    }
    // Kept only while her words are (30 days, `applyRetention`), and never past a withdrawn yes.
    const insightStats =
      insight === null || withdrewHealth
        ? {}
        : {
            insight: { readings: insight.kept.readings, prompt_version: insight.promptVersion },
            feedback: insight.kept.feedback,
          };
    const [read] = await tx
      .insert(weeklyReads)
      .values({
        familyId: family.id,
        memberId: member.id,
        weekStart,
        lines: value.lines,
        suggestion: value.suggestion,
        // What she mentioned leaves with the derived words her withdrawal removed.
        stats: withdrewHealth
          ? {
              ...stats,
              topics: [],
              patterns: stats.patterns.filter((pattern) => pattern.kind !== "came_back_to"),
              suggestion_day: null,
            }
          : {
              ...stats,
              ...insightStats,
              // The day the suggestion grows from, kept only when it is a day she answered this
              // week: the app shows that day's ask and summary beside the suggestion as its reason.
              suggestion_day: weeklyInput.days.some((day) => day.date === value.suggestionDay)
                ? value.suggestionDay
                : null,
            },
        promptVersion: isAiOff(outcome) ? DRAFTED_WITH_AI_OFF : outcome.record.promptVersion,
        createdAt: now,
      })
      .onConflictDoNothing()
      .returning();
    if (read === undefined) {
      return null;
    }
    await recordEvent(
      tx,
      {
        name: "weekly_read_drafted",
        familyId: family.id,
        memberId: member.id,
        props: {
          week_end: weekEnd,
          counted_days: counted.length,
          answered_days: answered.length,
          lines: value.lines.length,
          ok: outcome.ok,
          // Tells a draft made while AI was off from one whose call failed; both are not ok.
          ai_off: isAiOff(outcome),
          insight_readings: insight?.kept.readings.length ?? 0,
          insight_feedback: insight?.kept.feedback.length ?? 0,
        },
      },
      now,
    );
    // Sent as drafted, without waiting for the founder, where switched on. Her health words go in
    // only under her current yes (`weeklyHealthMentions`), and each organiser's feedback only in
    // their own copy; a read nobody can receive stays a draft for the founder to send.
    const sent =
      deps.config.weeklyReadAutoSend === true
        ? await deliverWeeklyRead(
            deps,
            tx,
            read,
            {
              lines: value.lines,
              suggestion: value.suggestion,
              includeHealth: true,
              feedback:
                insight === null || withdrewHealth
                  ? {}
                  : Object.fromEntries(
                      insight.kept.feedback.map((entry) => [
                        entry.member_id,
                        `${entry.landed}\n${entry.try_next}`,
                      ]),
                    ),
            },
            now,
          )
        : null;
    const delivered = sent !== null && typeof sent !== "string" ? sent : null;
    if (delivered !== null) {
      await recordEvent(tx, weeklyReadSentEvent(delivered, true), now);
    } else if (sent !== null) {
      deps.logger.warn("weekly_read_auto_send_refused", {
        memberId,
        weekEnd,
        result: sent,
      });
    }
    const admin = deps.config.adminConversationId;
    if (admin !== null) {
      await enqueueOutbound(deps, tx, {
        kind: "system",
        idempotencyKey: outboundKey("system", {
          conversationId: admin,
          suffix: `weekly_read_draft:${read.id}`,
        }),
        memberId: member.id,
        channel: ADMIN_CHANNEL,
        conversationId: admin,
        lang: ADMIN_LANG,
        text: t(
          ADMIN_LANG,
          delivered === null ? "admin.weekly_read_draft" : "admin.weekly_read_sent",
          {
            family: family.name,
            link: adminLink(deps.config, family.id),
          },
        ),
      });
    }
    return delivered;
  });
  if (delivered !== null) {
    await translateForHer(deps, delivered);
  }
}

// metrics ----------------------------------------------------------------------------------------

/**
 * Writes yesterday's `metrics_daily` row for every kept-light member of a family that is not being
 * deleted, her local yesterday, from her exchange of that day. A row already written is refreshed,
 * so a second run of the night changes nothing it should not. Returns the rows written.
 */
export async function rollupMetrics(deps: Deps): Promise<number> {
  const now = deps.clock.now();
  const rows = await deps.db
    .select({ member: members })
    .from(members)
    .innerJoin(families, eq(families.id, members.familyId))
    .where(
      and(
        isNull(families.deletedAt),
        or(eq(members.lightOn, true), isNotNull(members.lightConsentedAt)),
      ),
    )
    .orderBy(asc(members.createdAt), asc(members.id));
  let written = 0;
  for (const { member } of rows) {
    const day = addDays(localDateOf(now, member.tz), -1);
    if (member.lightStartsOn !== null && day < member.lightStartsOn) {
      continue;
    }
    const [weekDay] = await loadWeekDays(deps.db, member, day, day);
    if (weekDay === undefined) {
      continue;
    }
    const exchange = weekDay.exchange;
    const replyCount =
      exchange === null
        ? 0
        : (
            await deps.db
              .select({ id: replies.id })
              .from(replies)
              .where(and(eq(replies.exchangeId, exchange.id), eq(replies.toRecipient, true)))
          ).length;
    const [quiet] =
      exchange === null
        ? []
        : await deps.db
            .select()
            .from(quietEvents)
            .where(eq(quietEvents.exchangeId, exchange.id))
            .limit(1);
    const away = await deps.db
      .select({ id: awayPeriods.id })
      .from(awayPeriods)
      .where(
        and(
          eq(awayPeriods.memberId, member.id),
          isNull(awayPeriods.endedAt),
          lte(awayPeriods.fromDate, day),
          or(isNull(awayPeriods.toDate), gte(awayPeriods.toDate, day)),
        ),
      )
      .limit(1);
    const answerKind: Record<string, number> = {};
    for (const answer of weekDay.answers) {
      answerKind[answer.kind] = (answerKind[answer.kind] ?? 0) + 1;
    }
    const deliveredAt = exchange?.deliveredAt ?? null;
    const values = {
      delivered: deliveredAt === null ? 0 : 1,
      answered: weekDay.answeredAt === null ? 0 : 1,
      answerKind,
      latencyMin:
        deliveredAt === null || weekDay.answeredAt === null
          ? null
          : minutesBetween(deliveredAt, weekDay.answeredAt),
      replies: replyCount,
      readBack: exchange === null ? null : exchange.readBackAt !== null,
      quietNotice: quiet !== undefined && quiet.notifyCount > 0,
      quietOutcome: quiet?.outcome ?? null,
      away: away.length > 0,
      quietDay: exchange?.type === "hello",
    };
    await deps.db
      .insert(metricsDaily)
      .values({ day, familyId: member.familyId, memberId: member.id, ...values })
      .onConflictDoUpdate({ target: [metricsDaily.day, metricsDaily.memberId], set: values });
    written += 1;
  }
  deps.logger.info("metrics_rolled_up", { rows: written });
  return written;
}

// retention --------------------------------------------------------------------------------------

/** `exchanges.options` with every occurrence of the id removed, whatever shape the options take. */
function optionsWithout(id: string) {
  const asJson = sql`to_jsonb(${id}::text)`;
  const options = exchanges.options;
  return sql`case jsonb_typeof(${options})
    when 'array' then (select coalesce(jsonb_agg(element), '[]'::jsonb) from jsonb_array_elements(${options}) element where element <> ${asJson})
    when 'object' then (select coalesce(jsonb_object_agg(key, case when jsonb_typeof(value) = 'array' then (select coalesce(jsonb_agg(element), '[]'::jsonb) from jsonb_array_elements(value) element where element <> ${asJson}) else value end), '{}'::jsonb) from jsonb_each(${options}) where value <> ${asJson})
    else ${options} end`;
}

/**
 * Deletes one media file: the stored object first, so no object outlives its row, then in one
 * transaction the proof of deletion (the hash of `media:<id>`, never of the storage key or the
 * provider file id, L4), the id's removal from `exchanges.media_ids` and `exchanges.options`, and
 * the row; the foreign keys set the other references null.
 *
 * A photo choice keeps the id in its `media_ids`, a bare uuid that names nothing once the row is
 * gone: her pick is read by its place there (`resolveChoice` in `answers.ts`), and an arrival's "1"
 * and "2" answer it whenever she taps them, so removing the first photo would make her "1" name the
 * second and her "2" nothing. Every reader already drops an id with no row.
 *
 * With storage off (decision M) a row has no storage key and there is no object to delete, so the
 * proof and the row go as they always do. A row that was stored before storage was switched off
 * keeps an object nobody here can reach: that is logged, because only the founder can delete it.
 */
export async function deleteMedia(deps: Deps, row: Media, reason: string): Promise<void> {
  await deps.db.transaction(async (tx) => {
    // The row first (ADR-33): an ask being composed holds it `for share` until it commits, so the
    // ids are removed below only after its exchange exists, and never left naming a deleted photo.
    // Media before exchanges, as compose takes them. A row already gone went in another run.
    const [held] = await tx.select().from(media).where(eq(media.id, row.id)).for("update");
    if (held === undefined) return;
    if (
      reason === "expired" &&
      (held.kept || held.expiresAt === null || held.expiresAt > deps.clock.now())
    )
      return;
    // An ingestion attempt may have adopted a key since this sweep selected the row. Delete
    // the current object while holding the same row lock used by ingestion's adoption.
    if (held.storageKey !== null) {
      if (deps.media === null) {
        deps.logger.error("media_object_unreachable", { mediaId: row.id, reason });
        throw new Error("Cannot delete retained media while storage is disabled");
      }
      await deps.media.delete(held.storageKey);
    }
    await recordDeletion(tx, {
      objectType: "media",
      objectId: row.id,
      reason,
      at: deps.clock.now(),
    });
    await tx
      .update(exchanges)
      .set({ mediaIds: sql`array_remove(${exchanges.mediaIds}, ${row.id}::uuid)` })
      .where(
        and(sql`${row.id}::uuid = any(${exchanges.mediaIds})`, ne(exchanges.type, "photo_choice")),
      );
    await tx
      .update(exchanges)
      .set({ options: optionsWithout(row.id) })
      .where(
        and(isNotNull(exchanges.options), sql`${exchanges.options}::text like ${`%${row.id}%`}`),
      );
    await tx.delete(media).where(eq(media.id, row.id));
  });
}

/**
 * The translations of a family's objects. `translations` names its object by type and id with no
 * foreign key, so the family's cascade leaves them behind. The record lists every object type, so a
 * new one does not compile until it says where its family is. Joined by hand rather than with
 * `or()`, whose result may be undefined, and a delete given no condition would take every row.
 */
function familyTranslations(tx: Queryable, familyId: string): SQL {
  const exchangeIds = tx
    .select({ id: exchanges.id })
    .from(exchanges)
    .where(eq(exchanges.familyId, familyId));
  const objects: Record<Translation["objectType"], SQL> = {
    exchange: inArray(translations.objectId, exchangeIds),
    answer: inArray(
      translations.objectId,
      tx.select({ id: answers.id }).from(answers).where(inArray(answers.exchangeId, exchangeIds)),
    ),
    reply: inArray(
      translations.objectId,
      tx.select({ id: replies.id }).from(replies).where(inArray(replies.exchangeId, exchangeIds)),
    ),
    weekly_read: inArray(
      translations.objectId,
      tx.select({ id: weeklyReads.id }).from(weeklyReads).where(eq(weeklyReads.familyId, familyId)),
    ),
    story: inArray(
      translations.objectId,
      tx.select({ id: stories.id }).from(stories).where(eq(stories.familyId, familyId)),
    ),
    recipe: inArray(
      translations.objectId,
      tx.select({ id: recipes.id }).from(recipes).where(eq(recipes.familyId, familyId)),
    ),
  };
  const byType = Object.entries(objects).map(
    ([objectType, ids]) => sql`(${translations.objectType} = ${objectType} and ${ids})`,
  );
  return sql`(${sql.join(byType, sql` or `)})`;
}

/** Clears a kept-light member's Durable Object storage and alarm; other members have none. */
async function clearSchedulers(
  deps: Deps,
  rows: readonly { id: string; lightOn: boolean; lightConsentedAt: Date | null }[],
): Promise<void> {
  for (const row of rows) {
    if (row.lightOn || row.lightConsentedAt !== null) {
      await deps.scheduler.wakeAt(row.id, null);
    }
  }
}

/** A kept-light member still invited who never tapped Yes (a No deletes her at once). */
function neverAnswered(): SQL {
  return sql`${members.status} = 'invited' and ${members.lightConsentedAt} is null`;
}

/**
 * An ask a morning can still take (`prepareDay`), whose words that morning renders: never
 * delivered nor failed, composed or scheduled, and addressed to a member who is not left or
 * deceased. That holds for a whenever ask no morning has claimed, one dated for a morning not yet
 * past, and one whose morning passed unsent, which her next morning carries (flows §3.6).
 */
function stillWaiting(): SQL {
  return sql`${exchanges.deliveredAt} is null and ${exchanges.deliveryFailedAt} is null
    and ${exchanges.state} in ('composed', 'scheduled')
    and exists (select 1 from ${members} where ${members.id} = ${exchanges.recipientId} and ${members.status} not in ('left', 'deceased'))`;
}

/**
 * The members a rule deletes, in one transaction: their consent rows and their nearby contacts'
 * are forgotten first (flows §3.15, "Consent proofs"), or the delete fails on
 * `consents_subject_deleted_check`. Returns the deleted rows, for their schedulers.
 */
async function deleteMembers(
  deps: Deps,
  select: (tx: Queryable) => Promise<{ id: string }[]>,
  now: Date,
): Promise<{ id: string; lightOn: boolean; lightConsentedAt: Date | null }[]> {
  return deps.db.transaction(async (tx) => {
    await lockDeadLetters(tx);
    const ids = (await select(tx)).map((row) => row.id);
    if (ids.length === 0) {
      return [];
    }
    await forgetMembersWithTheirContacts(tx, ids, now);
    return tx.delete(members).where(inArray(members.id, ids)).returning({
      id: members.id,
      lightOn: members.lightOn,
      lightConsentedAt: members.lightConsentedAt,
    });
  });
}

/**
 * The pilot's retention rules (flows §3.15, ADR-24, ADR-28), one after the other, each reporting how
 * many rows it changed. Families whose deletion was requested go first, their media before them so
 * every file gets its proof of deletion; then expired media; then members who left 30 days ago; then
 * invited members who never answered, 30 days after their last invite expired; then the 30-day
 * clearing and deletion; then the 24-month deletion; then the proofs that stopped permitting
 * anything 5 years ago. Every deletion of a member or a contact forgets their consent rows first.
 * Every count is recorded in one `retention_deleted` event.
 */
export async function applyRetention(deps: Deps): Promise<Record<string, number>> {
  const now = deps.clock.now();
  const cutoff30 = new Date(now.getTime() - RETENTION_DAYS * DAY_MS);
  const cutoff24m = new Date(now.getTime());
  cutoff24m.setUTCMonth(cutoff24m.getUTCMonth() - RETENTION_MONTHS);
  const cutoff5y = new Date(now.getTime());
  cutoff5y.setUTCFullYear(cutoff5y.getUTCFullYear() - PROOF_RETENTION_YEARS);
  const counts: Record<string, number> = {};
  const db = deps.db;

  // Also covers an older Worker deleting an account during the migration/deploy window.
  counts.deleted_accounts_minimised = (
    await db
      .update(users)
      .set({
        deletedAuthSubjectHash: sql`coalesce(${users.deletedAuthSubjectHash}, encode(sha256(convert_to(${users.authSubject}, 'UTF8')), 'hex'))`,
        authSubject: null,
        displayName: "",
        email: null,
        phone: null,
        language: "en",
        tz: "UTC",
        privacyAcceptance: null,
        oneMomentADay: false,
        replyNotifications: false,
        turnReminders: false,
      })
      .where(
        and(
          isNotNull(users.deletedAt),
          or(
            isNotNull(users.authSubject),
            ne(users.displayName, ""),
            isNotNull(users.email),
            isNotNull(users.phone),
            isNotNull(users.privacyAcceptance),
            ne(users.language, "en"),
            ne(users.tz, "UTC"),
            eq(users.oneMomentADay, true),
            eq(users.replyNotifications, true),
            eq(users.turnReminders, true),
          ),
        ),
      )
      .returning({ id: users.id })
  ).length;
  // Like other deletion fingerprints, the denial proof lasts five years. Bare row references
  // may still be needed by a family's billing/history foreign keys, without an identity/profile.
  counts.deleted_account_proofs_expired = (
    await db
      .update(users)
      .set({ deletedAuthSubjectHash: null })
      .where(and(lt(users.deletedAt, cutoff5y), isNotNull(users.deletedAuthSubjectHash)))
      .returning({ id: users.id })
  ).length;

  counts.question_profiles_deleted = (
    await db
      .delete(questionProfiles)
      .where(lte(questionProfiles.expiresAt, now))
      .returning({ id: questionProfiles.authorId })
  ).length;

  counts.weekly_support_presentations_deleted = (
    await db
      .delete(weeklySupportPresentations)
      .where(lte(weeklySupportPresentations.expiresAt, now))
      .returning({ id: weeklySupportPresentations.id })
  ).length;
  counts.weekly_support_selections_deleted = (
    await db
      .delete(weeklySupportSelections)
      .where(lte(weeklySupportSelections.expiresAt, now))
      .returning({ id: weeklySupportSelections.id })
  ).length;

  // Dead jobs, which may hold a family's words, are kept 14 days at most (technical plan 2.7).
  counts.dead_letters_deleted = await deleteOldDeadLetters(deps);
  counts.dead_letters_scrubbed = await db.transaction((tx) => scrubDeadLetters(tx, now));

  counts.account_link_challenges_deleted = (
    await db
      .delete(accountLinkChallenges)
      .where(
        or(
          and(isNull(accountLinkChallenges.completedAt), lte(accountLinkChallenges.expiresAt, now)),
          lte(accountLinkChallenges.completedAt, new Date(now.getTime() - DAY_MS)),
        ),
      )
      .returning({ id: accountLinkChallenges.id })
  ).length;

  // A request reusing an expired receipt holds that row while it deletes the actor's other expired
  // rows, so a nightly delete that waited for it would close a lock cycle and PostgreSQL would
  // abort one side: the job, losing the rest of the night's rules, or the family's write. Skipping
  // the rows a request holds costs nothing, because the next night deletes them.
  const expiredReceipts = db
    .select({ id: apiRequestReceipts.id })
    .from(apiRequestReceipts)
    .where(lte(apiRequestReceipts.expiresAt, now))
    .for("update", { skipLocked: true });
  counts.api_request_receipts_deleted = (
    await db
      .delete(apiRequestReceipts)
      .where(inArray(apiRequestReceipts.id, expiredReceipts))
      .returning({ id: apiRequestReceipts.id })
  ).length;

  // Families whose deletion was requested, within 24 hours: media first, then everything cascades.
  const doomed = await db
    .select({ id: families.id })
    .from(families)
    .where(and(isNotNull(families.deletedAt), lte(families.deletedAt, now)));
  let familyMedia = 0;
  let familyTranslationsDeleted = 0;
  let familyAiOutputsCleared = 0;
  for (const family of doomed) {
    const files = await db.select().from(media).where(eq(media.familyId, family.id));
    for (const file of files) {
      await deleteMedia(deps, file, "family_deleted");
      familyMedia += 1;
    }
    const lit = await db
      .select({
        id: members.id,
        lightOn: members.lightOn,
        lightConsentedAt: members.lightConsentedAt,
      })
      .from(members)
      .where(eq(members.familyId, family.id));
    await db.transaction(async (tx) => {
      await lockDeadLetters(tx);
      await forgetFamilySubjects(tx, family.id, now);
      // Neither follows the cascade: translations have no foreign key, and the AI call log is kept
      // 24 months with its ids set null, which would leave her words in it unfindable for 30 days.
      // The ids are set null here too: a row this transaction updated has its member key checked
      // again when the cascade updates it, and by then the member is gone.
      familyTranslationsDeleted += (
        await tx
          .delete(translations)
          .where(familyTranslations(tx, family.id))
          .returning({ id: translations.objectId })
      ).length;
      familyAiOutputsCleared += (
        await tx
          .update(aiCalls)
          .set({ output: null, familyId: null, memberId: null })
          .where(
            and(
              isNotNull(aiCalls.output),
              or(
                eq(aiCalls.familyId, family.id),
                inArray(
                  aiCalls.memberId,
                  tx
                    .select({ id: members.id })
                    .from(members)
                    .where(eq(members.familyId, family.id)),
                ),
              ),
            ),
          )
          .returning({ id: aiCalls.id })
      ).length;
      await tx.delete(families).where(eq(families.id, family.id));
    });
    await clearSchedulers(deps, lit);
  }
  counts.families_deleted = doomed.length;
  counts.family_media_deleted = familyMedia;
  counts.family_translations_deleted = familyTranslationsDeleted;
  counts.family_ai_call_outputs_cleared = familyAiOutputsCleared;

  // The photo box (ADR-58): photos whose adder left go now, and the rest leave `asks/`.
  counts.photo_box_released = await releaseBoxPhotosOfLeavers(deps, now);
  counts.photo_box_moved = await keepBoxPhotosStored(deps);

  const expired = await db
    .select()
    .from(media)
    .where(and(eq(media.kept, false), isNotNull(media.expiresAt), lte(media.expiresAt, now)));
  for (const file of expired) {
    await deleteMedia(deps, file, "expired");
  }
  counts.media_deleted = expired.length;
  counts.media_orphans_deleted = await sweepInboundMediaOrphans(deps);

  const gone = await deleteMembers(
    deps,
    (tx) =>
      tx
        .select({ id: members.id })
        .from(members)
        .where(and(eq(members.status, "left"), lt(members.leftAt, cutoff30))),
    now,
  );
  await clearSchedulers(deps, gone);
  counts.members_deleted = gone.length;

  // An invited member who never answered holds only what setup stored: she goes 30 days after her
  // last invite expired (L7), her invites and nearby contacts with her. She has no scheduler. Her
  // profile is made with her first invite, which expires `INVITE_DAYS` later, so her own
  // `created_at` dates that expiry even once the invite is gone: it cascades away with the organiser
  // who sent it, who can leave in her first week and be deleted before she comes due.
  counts.invited_members_deleted = (
    await deleteMembers(
      deps,
      (tx) =>
        tx
          .select({ id: members.id })
          .from(members)
          .where(
            and(
              neverAnswered(),
              lt(members.createdAt, new Date(cutoff30.getTime() - INVITE_DAYS * DAY_MS)),
              sql`not exists (select 1 from ${invites} where ${invites.forMemberId} = ${members.id} and ${invites.expiresAt} >= ${cutoff30})`,
            ),
          ),
      now,
    )
  ).length;

  // Someone nearby asked on Telegram who never answered goes 14 days after the latest link to them
  // (nearby-contact consent, "What saying no means", ADR-36), as one who said no went at once.
  const NEARBY_UNANSWERED_DAYS = 14;
  const unanswered = await db
    .select()
    .from(nearbyContacts)
    .where(
      and(
        isNull(nearbyContacts.consentedAt),
        isNotNull(nearbyContacts.consentRequestedAt),
        lt(
          nearbyContacts.consentRequestedAt,
          new Date(now.getTime() - NEARBY_UNANSWERED_DAYS * DAY_MS),
        ),
      ),
    );
  for (const contact of unanswered) {
    await db.transaction((tx) => deleteContact(tx, contact, "nearby unanswered 14 days", now));
  }
  counts.nearby_unanswered_deleted = unanswered.length;

  // The ask's own words go 30 days after delivery, and an ask still waiting for her keeps them
  // until then (`stillWaiting`), one whose morning passed unsent included, since her next morning
  // carries it. One that can no longer reach her (a failed arrival, a withdrawn ask, an ask to a
  // member marked left or deceased) loses them 30 days after they were written: its `delivered_at`
  // stays null for good, and a NULL comparison would keep those words forever.
  counts.exchanges_cleared = (
    await db
      .update(exchanges)
      .set({ text: null, options: null })
      .where(
        and(
          lt(sql`coalesce(${exchanges.deliveredAt}, ${exchanges.createdAt})`, cutoff30),
          or(isNotNull(exchanges.text), isNotNull(exchanges.options)),
          sql`not (${stillWaiting()})`,
          // A story kept in the family book keeps its question (ADR-39).
          sql`not exists (select 1 from ${bookEntries} where ${bookEntries.exchangeId} = ${exchanges.id} and ${bookEntries.removedAt} is null)`,
        ),
      )
      .returning({ id: exchanges.id })
  ).length;
  // The same for the rendered message: `sent_at` stays null on a row that failed, was dropped, or
  // is still queued (on one a delivery holds, it is when that delivery took it), and the payload of
  // a quiet notice carries the nearby contacts' phone numbers.
  counts.outbound_payloads_cleared = (
    await db
      .update(outbound)
      .set({ payload: {} })
      .where(
        and(
          lt(sql`coalesce(${outbound.sentAt}, ${outbound.queuedAt})`, cutoff30),
          sql`${outbound.payload} <> '{}'::jsonb`,
        ),
      )
      .returning({ id: outbound.id })
  ).length;
  counts.chips_deleted = (
    await db.delete(chips).where(lt(chips.createdAt, cutoff30)).returning({ id: chips.exchangeId })
  ).length;
  counts.translations_deleted = (
    await db
      .delete(translations)
      .where(lt(translations.createdAt, cutoff30))
      .returning({ id: translations.objectId })
  ).length;
  counts.replies_cleared = (
    await db
      .update(replies)
      .set({ text: null })
      .where(and(lt(replies.createdAt, cutoff30), isNotNull(replies.text)))
      .returning({ id: replies.id })
  ).length;
  // The words in the payload are what she typed (`text`) and the chip or vote option she tapped
  // (`choice`), a copy of words the chips and options rules above delete; the index is no word.
  // An answer kept in the family book keeps her words and transcript (ADR-39); what the AI drew
  // from it (mentions, mood words, a flag's reason) goes at 30 days like any other.
  const inBook = sql`exists (select 1 from ${bookEntries} where ${bookEntries.exchangeId} = ${answers.exchangeId} and ${bookEntries.removedAt} is null)`;
  counts.book_answers_trimmed = (
    await db
      .update(answers)
      .set({ mentions: {}, moodWords: [], flagReason: null })
      .where(
        and(
          lt(answers.receivedAt, cutoff30),
          inBook,
          or(
            isNotNull(answers.flagReason),
            sql`${answers.mentions} <> '{}'::jsonb`,
            sql`cardinality(${answers.moodWords}) > 0`,
          ),
        ),
      )
      .returning({ id: answers.id })
  ).length;
  counts.answers_cleared = (
    await db
      .update(answers)
      .set({
        payload: sql`${answers.payload} - array['text', 'choice']`,
        transcript: null,
        wordsExpiredAt: sql`coalesce(${answers.wordsExpiredAt}, ${now})`,
        mentions: {},
        moodWords: [],
        flagReason: null,
      })
      .where(
        and(
          lt(answers.receivedAt, cutoff30),
          sql`not ${inBook}`,
          or(
            isNotNull(answers.transcript),
            isNotNull(answers.flagReason),
            sql`${answers.payload} ?| array['text', 'choice']`,
            sql`${answers.mentions} <> '{}'::jsonb`,
            sql`cardinality(${answers.moodWords}) > 0`,
          ),
        ),
      )
      .returning({ id: answers.id })
  ).length;
  counts.suggestions_cleared = (
    await db
      .update(suggestions)
      .set({ text: "" })
      .where(and(lt(suggestions.createdAt, cutoff30), ne(suggestions.text, "")))
      .returning({ id: suggestions.id })
  ).length;
  // Her dated plans end two days after their day (spec §12, `keepDatedPlans`), and in any case with
  // the 30 days of the words they came from. A reminder ends two days after it was due, done or not.
  // A recipe card she never answered goes with the 30 days of the words it came from (ADR-41).
  counts.recipe_drafts_deleted = (
    await db
      .delete(recipes)
      .where(and(eq(recipes.status, "draft"), lt(recipes.createdAt, cutoff30)))
      .returning({ id: recipes.id })
  ).length;
  counts.memory_facts_deleted = (
    await db
      .delete(memoryFacts)
      .where(or(lte(memoryFacts.expiresAt, now), lt(memoryFacts.createdAt, cutoff30)))
      .returning({ id: memoryFacts.id })
  ).length;
  counts.memory_candidates_deleted = await deleteExpiredMemoryCandidates(db, now);
  counts.memory_sharing_presentations_deleted = (
    await db
      .delete(memorySharingPresentations)
      .where(lte(memorySharingPresentations.expiresAt, now))
      .returning({ id: memorySharingPresentations.id })
  ).length;
  counts.memory_keep_tombstones_deleted = (
    await db
      .delete(memoryKeeps)
      .where(lt(memoryKeeps.removedAt, cutoff30))
      .returning({ id: memoryKeeps.id })
  ).length;
  // A source/permission guard may delete its last copy before retention. Close the content-free
  // proof so it follows the existing five-year withdrawn-consent rule, not indefinite retention.
  counts.memory_keep_proofs_closed = (
    await db
      .update(consents)
      .set({ withdrawnAt: now })
      .where(
        and(
          eq(consents.kind, "memory_keep"),
          isNull(consents.withdrawnAt),
          sql`not exists (select 1 from ${memoryKeeps} where ${memoryKeeps.keepConsentId} = ${consents.id} and ${memoryKeeps.removedAt} is null)`,
        ),
      )
      .returning({ id: consents.id })
  ).length;
  counts.reminders_deleted = (
    await db
      .delete(reminders)
      .where(
        or(
          lt(reminders.dueDate, sql`(${now.toISOString()}::timestamptz - interval '2 days')::date`),
          lt(reminders.createdAt, cutoff30),
        ),
      )
      .returning({ id: reminders.id })
  ).length;
  // Her words in a noticed need go with the answer they came from (ADR-63).
  counts.care_needs_deleted = await deleteExpiredCareNeeds(db, now);
  counts.ai_call_outputs_cleared = (
    await db
      .update(aiCalls)
      .set({ output: null })
      .where(and(lt(aiCalls.at, cutoff30), isNotNull(aiCalls.output)))
      .returning({ id: aiCalls.id })
  ).length;
  counts.ask_to_check_replies_cleared = (
    await db
      .update(quietEvents)
      .set({
        askToCheck: sql`(select coalesce(jsonb_agg(case when entry ? 'reply' then jsonb_set(entry, '{reply}', 'null'::jsonb) else entry end), '[]'::jsonb) from jsonb_array_elements(${quietEvents.askToCheck}) entry)`,
      })
      .where(
        and(
          lt(quietEvents.openedAt, cutoff30),
          sql`exists (select 1 from jsonb_array_elements(${quietEvents.askToCheck}) entry where entry ? 'reply' and jsonb_typeof(entry -> 'reply') <> 'null')`,
        ),
      )
      .returning({ id: quietEvents.id })
  ).length;
  counts.message_refs_deleted = (
    await db
      .delete(messageRefs)
      .where(lt(messageRefs.createdAt, cutoff30))
      .returning({ id: messageRefs.messageId })
  ).length;
  counts.invites_deleted = (
    await db
      .delete(invites)
      .where(
        and(
          or(
            lt(invites.acceptedAt, cutoff30),
            and(isNull(invites.acceptedAt), lt(invites.expiresAt, cutoff30)),
          ),
          // An invite meant for a member who never answered dates her deletion in the rule above, so
          // it stays until she is deleted and goes with her.
          sql`not exists (select 1 from ${members} where ${members.id} = ${invites.forMemberId} and ${neverAnswered()})`,
        ),
      )
      .returning({ id: invites.id })
  ).length;
  counts.onboarding_sessions_deleted = (
    await db
      .delete(onboardingSessions)
      .where(lt(onboardingSessions.expiresAt, now))
      .returning({ id: onboardingSessions.conversationId })
  ).length;

  // Push (ADR-34): a ticket whose receipt was never read — push off since, or the check failing —
  // goes 2 days after its send. The receipts check may hold a ticket as it settles it; the night
  // skips it rather than wait, and the next night, or the check itself, deletes it.
  const staleTickets = db
    .select({ id: pushTickets.id })
    .from(pushTickets)
    .where(lt(pushTickets.createdAt, new Date(now.getTime() - PUSH_TICKET_RETENTION_DAYS * DAY_MS)))
    .for("update", { skipLocked: true });
  counts.push_tickets_deleted = (
    await db
      .delete(pushTickets)
      .where(inArray(pushTickets.id, staleTickets))
      .returning({ id: pushTickets.id })
  ).length;

  counts.events_deleted = (
    await db.delete(events).where(lt(events.at, cutoff24m)).returning({ id: events.id })
  ).length;
  counts.metrics_deleted = (
    await db
      .delete(metricsDaily)
      .where(lt(metricsDaily.day, localDateOf(cutoff24m, "UTC")))
      .returning({ id: metricsDaily.memberId })
  ).length;
  counts.ai_calls_deleted = (
    await db.delete(aiCalls).where(lt(aiCalls.at, cutoff24m)).returning({ id: aiCalls.id })
  ).length;
  counts.outbound_deleted = (
    await db.delete(outbound).where(lt(outbound.queuedAt, cutoff24m)).returning({ id: outbound.id })
  ).length;

  // A standing yes whose subject still exists is never deleted by age: Vela still relies on it. A
  // proof that stopped permitting anything is kept 5 years from when it stopped (L5).
  counts.consents_deleted = (
    await db
      .delete(consents)
      .where(
        and(
          or(
            eq(consents.answer, "no"),
            isNotNull(consents.withdrawnAt),
            isNotNull(consents.subjectDeletedAt),
          ),
          // greatest() skips nulls: the latest of the times that are set.
          lt(
            sql`greatest(${consents.givenAt}, ${consents.withdrawnAt}, ${consents.subjectDeletedAt})`,
            cutoff5y,
          ),
        ),
      )
      .returning({ id: consents.id })
  ).length;
  counts.deletions_deleted = (
    await db
      .delete(deletions)
      .where(lt(deletions.deletedAt, cutoff5y))
      .returning({ id: deletions.id })
  ).length;

  // ADR-48: the founder's readings and the organisers' feedback quote her words, so they go when
  // her words do, 30 days after the week ends. There is no lower age bound: cleanup must catch up
  // after an outage or restore. Filter content-bearing rows in SQL so already-cleared history costs
  // no decryption. There is no age floor: overdue copies must still expire after an outage.
  const lastStart = addDays(localDateOf(cutoff30, "UTC"), 1 - DAYS_IN_WEEK);
  const aging = await db
    .select({ id: weeklyReads.id })
    .from(weeklyReads)
    .where(
      and(
        lte(weeklyReads.weekStart, lastStart),
        sql`${weeklyReads.stats} ?| array['insight', 'feedback', 'sent_feedback']`,
      ),
    )
    .orderBy(asc(weeklyReads.weekStart), asc(weeklyReads.id));
  counts.weekly_insights_cleared = 0;
  for (const { id } of aging) {
    // Each read under its row lock, as the founder's send writes `stats` under it, so neither
    // write loses the other's.
    const cleared = await db.transaction(async (tx) => {
      const [read] = await tx
        .select({ stats: weeklyReads.stats })
        .from(weeklyReads)
        .where(eq(weeklyReads.id, id))
        .for("update");
      if (
        read === undefined ||
        (!Object.hasOwn(read.stats, "insight") &&
          !Object.hasOwn(read.stats, "feedback") &&
          !Object.hasOwn(read.stats, "sent_feedback"))
      ) {
        return false;
      }
      const {
        insight: _insight,
        feedback: _feedback,
        sent_feedback: _sentFeedback,
        ...kept
      } = read.stats;
      await tx.update(weeklyReads).set({ stats: kept }).where(eq(weeklyReads.id, id));
      return true;
    });
    if (cleared) counts.weekly_insights_cleared += 1;
  }

  await recordEvent(db, { name: "retention_deleted", props: counts }, now);
  deps.logger.info("retention_applied", counts);
  return counts;
}
