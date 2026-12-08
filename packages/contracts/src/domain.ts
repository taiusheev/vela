/**
 * The domain vocabulary shared by every package. Each concept is a const tuple (the single source
 * of the allowed values), a Zod schema built from it, and a TypeScript type inferred from the
 * schema. Database CHECK constraints in @vela/db are generated from the same tuples.
 *
 * Spec: product/05-product-spec-v2.md. Architecture: architecture/02-technical-architecture-v2.md.
 */
import { z } from "zod";

export const LANGS = ["en", "zh-TW", "ja", "de", "hi", "ru"] as const;
export const Lang = z.enum(LANGS);
export type Lang = z.infer<typeof Lang>;

/** Languages with complete copy at MVP. Other languages fall back to English copy. */
export const MVP_LANGS = ["en", "zh-TW"] as const satisfies readonly Lang[];

export const REGIONS = ["apac", "eu", "us"] as const;
export const Region = z.enum(REGIONS);
export type Region = z.infer<typeof Region>;

export const PLANS = ["free", "light"] as const;
export const Plan = z.enum(PLANS);
export type Plan = z.infer<typeof Plan>;

export const SUBSCRIPTION_STATUSES = ["trial", "active", "grace", "lapsed", "cancelled"] as const;
export const SubscriptionStatus = z.enum(SUBSCRIPTION_STATUSES);
export type SubscriptionStatus = z.infer<typeof SubscriptionStatus>;

export const ROLES = ["organiser", "member"] as const;
export const Role = z.enum(ROLES);
export type Role = z.infer<typeof Role>;

export const MEMBER_STATUSES = ["invited", "active", "paused", "left", "deceased"] as const;
export const MemberStatus = z.enum(MEMBER_STATUSES);
export type MemberStatus = z.infer<typeof MemberStatus>;

export const AGE_BANDS = ["child", "teen", "adult", "elder"] as const;
export const AgeBand = z.enum(AGE_BANDS);
export type AgeBand = z.infer<typeof AgeBand>;

/**
 * Who she is to the organiser who set her up (onboarding, founder, 19 October 2026): it chooses
 * "she", "he" or "they" in the organiser's screens. "other" is anyone else, written about as "they".
 */
export const KEPT_LIGHT_RELATIONSHIPS = [
  "mother",
  "father",
  "grandmother",
  "grandfather",
  "other",
] as const;
export const KeptLightRelationship = z.enum(KEPT_LIGHT_RELATIONSHIPS);
export type KeptLightRelationship = z.infer<typeof KeptLightRelationship>;

/**
 * What she loves to talk about, as the organiser chose at setup: the topics her suggested questions
 * are drawn from. Each maps to topics of the question bank (`apps/app/src/data/onboarding.ts`).
 * Nothing here names health, belief or politics: the bank asks about her life, her knowledge and her
 * opinions only.
 */
export const INTEREST_TOPICS = [
  "cooking",
  "garden",
  "family",
  "old_days",
  "music",
  "festivals",
  "films_books",
  "friends",
  "travel",
  "making",
  "work",
  "sayings",
] as const;
export const InterestTopic = z.enum(INTEREST_TOPICS);
export type InterestTopic = z.infer<typeof InterestTopic>;

/**
 * How she likes to answer, as the organiser chose at setup, so her morning can offer the easiest
 * way first. An empty list is the organiser's "not sure yet".
 */
export const REPLY_WAYS = ["text", "voice", "photo", "tap"] as const;
export const ReplyWay = z.enum(REPLY_WAYS);
export type ReplyWay = z.infer<typeof ReplyWay>;

/**
 * How often the organiser and she talk now, as the organiser chose at setup (onboarding v2, "How do
 * you and Mom talk?"). Code uses it to choose gentler first questions; it is never sent to the AI.
 */
export const TALK_RHYTHMS = ["often", "sometimes", "rarely"] as const;
export const TalkRhythm = z.enum(TALK_RHYTHMS);
export type TalkRhythm = z.infer<typeof TalkRhythm>;

/**
 * What the organiser asked Vela never to bring up, as chosen at setup (onboarding v2). Code keeps
 * questions touching these out of her mornings (`avoid-topics.ts` in `@vela/copy`); they are never
 * sent to the AI, since "her health" is itself a health word (ADR-47). `partner` is her husband or
 * wife, which the app names from her relationship ("Dad" for a mother). The organiser may add up to
 * `AVOID_WORDS_MAX` words of their own, matched the same way.
 */
export const AVOID_TOPICS = ["money", "health", "work", "partner"] as const;
export const AvoidTopic = z.enum(AVOID_TOPICS);
export type AvoidTopic = z.infer<typeof AvoidTopic>;
export const AVOID_WORDS_MAX = 3;
export const AVOID_WORD_MAX = 40;

/** Where a member receives their daily arrival. */
export const SURFACES = ["app", "parent-surface", "line", "whatsapp", "telegram", "voice"] as const;
export const Surface = z.enum(SURFACES);
export type Surface = z.infer<typeof Surface>;

/** Transport a channel adapter implements. */
export const CHANNELS = ["line", "whatsapp", "telegram", "voice", "app", "device"] as const;
export const Channel = z.enum(CHANNELS);
export type Channel = z.infer<typeof Channel>;

export const EXCHANGE_TYPES = [
  "question",
  "photo_choice",
  "voice_note",
  "word",
  "story",
  "recipe",
  "memory_photo",
  "vote",
  "hello",
] as const;
export const ExchangeType = z.enum(EXCHANGE_TYPES);
export type ExchangeType = z.infer<typeof ExchangeType>;

/** Spec §3. `withdrawn` is terminal and only reachable before delivery. */
export const EXCHANGE_STATES = [
  "composed",
  "scheduled",
  "delivered",
  "seen",
  "answered",
  "replied",
  "read_back",
  "archived",
  "withdrawn",
] as const;
export const ExchangeState = z.enum(EXCHANGE_STATES);
export type ExchangeState = z.infer<typeof ExchangeState>;

export const WHEN_RULES = ["tomorrow", "date", "whenever", "now"] as const;
export const WhenRule = z.enum(WHEN_RULES);
export type WhenRule = z.infer<typeof WhenRule>;

export const ANSWER_KINDS = [
  "voice",
  "chip",
  "photo_pick",
  "vote",
  "heart",
  "text",
  "photo",
  "fine",
  /** "Not okay" on the check-in after a morning she has not answered (ADR-54): she answered, unwell. */
  "not_okay",
  "sticker",
  /** Any other content (video, document, location, contact): still a sign of life. */
  "other",
] as const;
export const AnswerKind = z.enum(ANSWER_KINDS);
export type AnswerKind = z.infer<typeof AnswerKind>;

export const REPLY_KINDS = ["heart", "laugh", "hug", "text", "voice", "photo"] as const;
export const ReplyKind = z.enum(REPLY_KINDS);
export type ReplyKind = z.infer<typeof ReplyKind>;

/** Reaction kinds are the subset of reply kinds that carry no content. */
export const REACTION_KINDS = ["heart", "laugh", "hug"] as const satisfies readonly ReplyKind[];
export type ReactionKind = (typeof REACTION_KINDS)[number];

/** Spec §2.2: what a member's light shows. */
export const LIGHT_STATES = ["resting", "lit", "quiet", "away", "paused", "none"] as const;
export const LightState = z.enum(LIGHT_STATES);
export type LightState = z.infer<typeof LightState>;

export const OUTBOUND_KINDS = [
  "conversation",
  "arrival",
  "repeat",
  "turn_prompt",
  "answer_receipt",
  "answer_post",
  "quiet_notice",
  "quiet_resolved",
  "weekly_read",
  "ack",
  "nearby_ask",
  "nearby_auto_ask",
  "flag",
  "consent",
  "onboarding",
  "system",
] as const;
export const OutboundKind = z.enum(OUTBOUND_KINDS);
export type OutboundKind = z.infer<typeof OutboundKind>;

/**
 * Spec §15: at most one message of each of these kinds per member per local day. Enforced by a
 * partial unique index on outbound (member_id, local_day, kind), not by application discipline.
 */
export const BUDGETED_OUTBOUND_KINDS = [
  "arrival",
  "repeat",
  "turn_prompt",
  "weekly_read",
  "ack",
  "answer_receipt",
] as const satisfies readonly OutboundKind[];
export type BudgetedOutboundKind = (typeof BUDGETED_OUTBOUND_KINDS)[number];

export const OUTBOUND_STATUSES = ["queued", "sent", "failed", "dropped"] as const;
export const OutboundStatus = z.enum(OUTBOUND_STATUSES);
export type OutboundStatus = z.infer<typeof OutboundStatus>;

export const QUIET_OUTCOMES = [
  "answered_late",
  "away",
  "fine_known",
  "true_concern",
  "unknown",
] as const;
export const QuietOutcome = z.enum(QUIET_OUTCOMES);
export type QuietOutcome = z.infer<typeof QuietOutcome>;

export const AWAY_SOURCES = ["organiser", "member", "answer", "pattern"] as const;
export const AwaySource = z.enum(AWAY_SOURCES);
export type AwaySource = z.infer<typeof AwaySource>;

/** What a member's scheduler can wake up for (architecture §6). */
export const WAKE_KINDS = [
  "arrival",
  "repeat",
  "quiet",
  "turn_prompt",
  "prepare",
  "weekly_read",
] as const;
export const WakeKind = z.enum(WAKE_KINDS);
export type WakeKind = z.infer<typeof WakeKind>;

export const MEDIA_KINDS = ["audio", "image"] as const;
export const MediaKind = z.enum(MEDIA_KINDS);
export type MediaKind = z.infer<typeof MediaKind>;

/**
 * What a `consents` row is about. `health_words` is her separate written agreement that Vela may
 * carry her words about her health to the organisers (ADR-27): asked once, right after her yes to
 * the light, with its own buttons, because Taiwan's PDPA Article 6 accepts only a consent of its own
 * for data that may be medical.
 */
export const CONSENT_KINDS = [
  "light",
  "nearby",
  "privacy_notice",
  "pilot",
  "health_words",
  "rich_memories",
  "memory_keep",
  /** Her own yes to Vela noticing everyday needs in her answers for her family (ADR-63). */
  "care_noticing",
] as const;
export const ConsentKind = z.enum(CONSENT_KINDS);
export type ConsentKind = z.infer<typeof ConsentKind>;

/**
 * The answer a `consents` row records. A decline is a row of its own, not a missing row, so Vela can
 * prove a no as well as a yes after the person's data is deleted (ADR-28); only a yes can later be
 * withdrawn.
 */
export const CONSENT_ANSWERS = ["yes", "no"] as const;
export const ConsentAnswer = z.enum(CONSENT_ANSWERS);
export type ConsentAnswer = z.infer<typeof ConsentAnswer>;

/**
 * What the founder does on the Access-protected admin page. Every use writes an `admin_access_log`
 * row (its `action` CHECK comes from this tuple) and records the domain event for what it changed:
 * `view` → `admin_page_opened`; `record_consent` → `consent_given`; `record_contact_consent` →
 * `consent_given` or `consent_declined` (kind `nearby`); `add_contact` → `nearby_contact_added`,
 * followed by `consent_given` (kind `nearby`) when the contact is added with their yes, the one
 * action that records two events; `remove_contact` → `nearby_contact_removed`; `set_away` and
 * `end_away` → `away_set` (source `organiser`) and `away_ended`; `mark_left` → `member_left`;
 * `mark_deceased` → `member_marked_deceased`; `delete_family` → `family_deletion_requested`;
 * `send_weekly_read` → `weekly_read_sent`; `create_invite` → `invite_created`.
 */
export const ADMIN_ACTIONS = [
  "view",
  "record_consent",
  "record_contact_consent",
  "add_contact",
  "remove_contact",
  "set_away",
  "end_away",
  "mark_left",
  "mark_deceased",
  "delete_family",
  "send_weekly_read",
  /**
   * A fresh kept-light member and invite for a family whose member said no or never answered: a no
   * deletes her profile (ADR-28), so inviting again starts from a new member.
   */
  "create_invite",
  /** The trial roster (ADR-45): a Telegram identity approved, or no longer approved, for the pilot. */
  "roster_add",
  "roster_remove",
  /** The closed test's families (ADR-52): a family approved, or no longer approved, to take part. */
  "family_approve",
  "family_unapprove",
  /** An organiser's weekly feedback on their own messages, off at their request or back on (ADR-48). */
  "weekly_feedback_off",
  "weekly_feedback_on",
  /** A need Vela noticed, checked by the founder before the family sees it (ADR-63). */
  "care_approve",
  "care_drop",
] as const;
export const AdminAction = z.enum(ADMIN_ACTIONS);
export type AdminAction = z.infer<typeof AdminAction>;

/** A calendar date in a member's own time zone, `YYYY-MM-DD`. */
export const LocalDate = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, "expected YYYY-MM-DD")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number) as [number, number, number];
    const probe = new Date(Date.UTC(year, month - 1, day));
    return probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day;
  }, "not a real calendar date");
export type LocalDate = z.infer<typeof LocalDate>;

/** A wall-clock time in a member's own time zone, `HH:MM` (24-hour). */
export const LocalTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "expected HH:MM");
export type LocalTime = z.infer<typeof LocalTime>;

/**
 * A zone that is only a fixed offset: `+08:00`, or the tz database's `Etc/GMT-8` (its sign is
 * inverted: it means UTC+8). Signed names that mean UTC (`Etc/GMT+0`, `GMT-0`) match too, so the
 * rule reads the same for every N. Any letter case matches, as it does in `Intl`.
 */
const FIXED_OFFSET_ZONE = /^(?:[+-]|(?:etc\/)?gmt[+-]\d+$)/i;

/**
 * The one time zone rule: true for an IANA zone name the runtime's time zone data recognises,
 * including `UTC` and `Etc/UTC`. Fixed offsets are refused even though `Intl` accepts them: a member
 * stored with an offset would silently lose daylight saving and receive her morning an hour off for
 * half the year. `@vela/core` delegates here, so the schema and the scheduler never disagree.
 *
 * Both the name as given and the name the runtime resolves it to are checked: runtimes differ in
 * which aliases they canonicalise, and an offset written with the Unicode minus sign (U+2212)
 * resolves to `-08:00` without matching as given.
 */
export function isIanaTimeZone(name: string): boolean {
  let resolved: string;
  try {
    resolved = new Intl.DateTimeFormat("en-US", { timeZone: name }).resolvedOptions().timeZone;
  } catch {
    return false;
  }
  return !FIXED_OFFSET_ZONE.test(name) && !FIXED_OFFSET_ZONE.test(resolved);
}

/** An IANA time zone name, e.g. `Asia/Taipei`, under the rule in `isIanaTimeZone`. */
export const TimeZone = z.string().refine(isIanaTimeZone, "not a recognised IANA time zone");
export type TimeZone = z.infer<typeof TimeZone>;

/** ISO 3166-1 alpha-2 country code, upper case. */
export const CountryCode = z.string().regex(/^[A-Z]{2}$/, "expected ISO 3166-1 alpha-2");
export type CountryCode = z.infer<typeof CountryCode>;

// ---------------------------------------------------------------------------------------------
// Push (build plan 3.8, ADR-34)
// ---------------------------------------------------------------------------------------------

/** The phones an app installation registers for push from. The app never registers on the web. */
export const PUSH_PLATFORMS = ["ios", "android"] as const;
export const PushPlatform = z.enum(PUSH_PLATFORMS);
export type PushPlatform = z.infer<typeof PushPlatform>;

/**
 * What the phone allows the app, as the app reads it when it registers: iOS's own status on an
 * iPhone. Only `granted` can be told anything: `denied` shows nothing, and `provisional`, which the
 * app never asks for, delivers quietly to the notification list with no banner and no sound, which
 * a quiet morning cannot be left to.
 */
export const PUSH_PERMISSIONS = ["granted", "denied", "provisional"] as const;
export const PushPermission = z.enum(PUSH_PERMISSIONS);
export type PushPermission = z.infer<typeof PushPermission>;

/**
 * The ordinary pushes (spec §15): at most one of each per member per local day, held by the same
 * budget index as every other channel (`outbound_budget_idx`), and never sent while the reader's
 * "One moment a day" is off. The weekly read is pushed only to an organiser it reached in the app
 * alone, since one sent on their messenger already holds that day's budget.
 */
export const ORDINARY_PUSH_KINDS = [
  "answer_receipt",
  "turn_prompt",
  "weekly_read",
] as const satisfies readonly BudgetedOutboundKind[];
export type OrdinaryPushKind = (typeof ORDINARY_PUSH_KINDS)[number];

/**
 * The pushes that are never budgeted and never stopped by "One moment a day": that her morning has
 * gone quiet, that it is settled, and that she tapped "Not okay" on her check-in (a `flag`, ADR-57).
 * Only that flag is pushed, and in words that say nothing about her health: a flag raised from her
 * words is not, since her words must not travel through Apple or Google.
 */
export const PUSH_EXCEPTION_KINDS = [
  "quiet_notice",
  "quiet_resolved",
  "flag",
] as const satisfies readonly OutboundKind[];
export type PushExceptionKind = (typeof PUSH_EXCEPTION_KINDS)[number];

/** Every kind an outbound row on the `app` channel may be. */
export const PUSH_KINDS = [...ORDINARY_PUSH_KINDS, ...PUSH_EXCEPTION_KINDS] as const;
export const PushKind = z.enum(PUSH_KINDS);
export type PushKind = z.infer<typeof PushKind>;
