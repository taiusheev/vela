/**
 * The ports every service receives (code design §8). Services never import platform code: the
 * clock, queues, the scheduler, storage, the channels, and the AI arrive here, wired by the worker
 * in production and by the harness in tests.
 */
import type { Ai, Stt } from "@vela/ai";
import {
  CHANNEL_SEND_ERROR_CODES,
  type Channel,
  type ChannelAdapter,
  ChannelSendError,
  type ChannelSendErrorCode,
  type Lang,
  type Region,
} from "@vela/contracts";
import type { VelaDatabase } from "@vela/db";
import type { PilotAdmission } from "./pilot-admission.ts";

export interface Clock {
  now(): Date;
}

/** Fields are flat and content-free: never message text, transcripts, phone numbers, or tokens. */
export interface Logger {
  info(event: string, fields?: Record<string, unknown>): void;
  warn(event: string, fields?: Record<string, unknown>): void;
  error(event: string, fields?: Record<string, unknown>): void;
}

export interface Random {
  /** A base64url token; invite tokens. */
  token(bytes?: number): string;
}

export interface JobQueue<J> {
  send(job: J, options?: { delaySeconds?: number }): Promise<void>;
}

export interface MemberScheduler {
  /** Sets the member's next wake; `null` deletes the alarm and everything the object stores. */
  wakeAt(memberId: string, at: Date | null): Promise<void>;
}

/** Vela's own storage for the media a family sends: one object per key, written once and deleted. */
export interface MediaStore {
  put(key: string, body: ArrayBuffer, mime: string): Promise<void>;
  get(key: string): Promise<{ body: ArrayBuffer; mime: string } | null>;
  delete(key: string): Promise<void>;
  /** Whether an object is there, without its bytes: its size and type, or null (ADR-33). */
  head(key: string): Promise<{ bytes: number; mime: string } | null>;
  /** Optional metadata listing for orphan cleanup; no object content is returned. */
  list?(input: { prefix: string; cursor?: string; limit: number }): Promise<{
    objects: { key: string; uploadedAt: Date }[];
    cursor: string | null;
  }>;
}

/**
 * That a reconciliation finished. The Worker records the time where a watchdog outside Cloudflare
 * reads it, so a Worker, cron, or database that stopped shows as silence rather than as a quiet
 * family.
 */
export interface Heartbeat {
  ping(): Promise<void>;
}

export interface ChannelRegistry {
  get(channel: Channel): ChannelAdapter;
}

// Push (ADR-34) -------------------------------------------------------------------------------

/**
 * One push to one installation of the app. Its text is names and times only, and its `data` ids
 * only (the contract's `PushData`): both pass through Expo, Apple and Google. Never a title, never
 * a badge.
 */
export interface PushMessage {
  /** The device's Expo push token. */
  readonly to: string;
  readonly body: string;
  readonly data?: Readonly<Record<string, string>>;
  /** Android's notification channel, which decides sound and importance there. */
  readonly channelId?: string;
  readonly priority?: "default" | "normal" | "high";
  readonly interruptionLevel?: "active" | "passive" | "time-sensitive";
  readonly sound?: "default" | null;
  /** Seconds Apple or Google keep trying to deliver it. */
  readonly ttl?: number;
  /** iOS: notifications with one thread stack together in the notification list. */
  readonly threadId?: string;
  /** iOS: a later push with the same id replaces the one already shown. */
  readonly collapseId?: string;
  /** Android: a later push with the same tag replaces the one already shown. */
  readonly tag?: string;
}

/**
 * Why a push was not taken, by Expo when it was sent or by Apple or Google in its receipt, or why a
 * whole request failed.
 */
export interface PushFailure {
  /**
   * What the gateway does with it: `blocked` is a device that is gone (DeviceNotRegistered), a
   * retryable code may pass on another try, and the rest never will.
   */
  readonly code: ChannelSendErrorCode;
  /** Vela's own push credentials were refused: no retry mends it, and the founder is to be told. */
  readonly misconfigured: boolean;
  /** Expo's own name for it, or `http_<status>`, `network`, `timeout`: a label, safe to log. */
  readonly reason: string;
  /** For `outbound.error`: bounded, and never a token or what was sent. */
  readonly message: string;
}

/** What was answered for one message: accepted, with the id its receipt is read by, or not. */
export type PushResult =
  | { readonly status: "ok"; readonly id: string }
  | { readonly status: "error"; readonly failure: PushFailure };

/** What Apple or Google made of an accepted push. */
export type PushReceipt =
  | { readonly status: "ok" }
  | { readonly status: "error"; readonly failure: PushFailure };

/**
 * Expo's push service (ADR-34), or `null` while the Worker's `PUSH_SEND` is "off": then no push is
 * made or sent, a device counts toward nobody being told, and no receipt is read, while devices are
 * still registered, ready for the switch.
 */
export interface PushPort {
  /**
   * One result per message, in the order given. Throws a `ChannelSendError` only when nothing was
   * accepted (retry it as its code says); when it carries `failure` (`pushFailureOf`), that says
   * whether Vela's own credentials were refused.
   */
  send(messages: readonly PushMessage[]): Promise<readonly PushResult[]>;
  /**
   * The receipts that are ready, by ticket id. An id left out is not ready yet, or is older than
   * Expo keeps receipts (24 hours). Throws when the check cannot be made; asking again is safe.
   */
  getReceipts(ids: readonly string[]): Promise<Readonly<Record<string, PushReceipt>>>;
}

/** The `PushFailure` a push port's thrown error carries, or null for any other error. */
export function pushFailureOf(error: unknown): PushFailure | null {
  if (!(error instanceof ChannelSendError) || !("failure" in error)) {
    return null;
  }
  const failure: unknown = error.failure;
  if (
    typeof failure === "object" &&
    failure !== null &&
    "code" in failure &&
    "misconfigured" in failure &&
    "reason" in failure &&
    "message" in failure &&
    typeof failure.misconfigured === "boolean" &&
    typeof failure.reason === "string" &&
    typeof failure.message === "string" &&
    CHANNEL_SEND_ERROR_CODES.some((code) => code === failure.code)
  ) {
    return {
      code: error.code,
      misconfigured: failure.misconfigured,
      reason: failure.reason,
      message: failure.message,
    };
  }
  return null;
}

export type OutboundJob = { type: "deliver"; outboundId: string };
export type MediaJob =
  | { type: "ingest_answer_media"; answerId: string }
  | { type: "ingest_exchange_media"; mediaId: string };
export type UnderstandJob = { type: "understand_answer"; answerId: string };

/** The other deployed environment, whose `/healthz` each reconcile checks (technical plan 2.3). */
export interface PeerHealthz {
  readonly environment: "staging" | "production";
  /** Its public `/healthz`: https, content-free, the same address the GitHub watchdog reads. */
  readonly url: string;
}

export interface Config {
  /**
   * The other environment's health check: staging watches production and production watches
   * staging, each from its own Cloudflare account, so a stopped Worker, cron or database there is
   * told to this environment's admin chat within about half an hour. Absent or null checks nothing.
   */
  peerHealthz?: PeerHealthz | null;
  /** Explicit private trial admission; absent or null preserves the normal product behavior. */
  pilotAdmission?: PilotAdmission | null;
  /**
   * Whether the weekly read is drafted with the founder's reading of what may lie beneath the week's
   * words and each organiser's feedback on their own messages (ADR-48, `WEEKLY_INSIGHT`). Absent
   * means not.
   */
  weeklyInsight?: boolean;
  /**
   * Whether Vela asks the people nearby who said yes to look in when nobody acted on a quiet
   * morning's first notice for two hours (ADR-60, `NEARBY_AUTO_ASK`). Absent means not.
   */
  nearbyAutoAsk?: boolean;
  /**
   * Whether the weekly read goes to the organisers as soon as it is drafted, without waiting for
   * the founder's send (`WEEKLY_READ_AUTO_SEND`). Absent means it waits. Off in production until
   * the privacy notice stops promising that the founder checks each read first.
   */
  weeklyReadAutoSend?: boolean;
  /**
   * Whether an organiser who chose it has Vela's suggestion, drafted in their own style, sent in
   * their name on a morning nobody in the family wrote for (`SEND_AS_ME`). Absent means not.
   */
  sendAsMe?: boolean;
  /**
   * Whether Vela turns photos from the family's photo box into her free mornings (ADR-58,
   * `PHOTO_BOX`). Absent means not; off in production until the privacy notice describes the box.
   */
  photoBox?: boolean;
  /**
   * Whether setup's "How do you and Mom talk?" answers are kept (onboarding v2, `TALK_SETUP`): how
   * often they talk, and what Vela should never bring up. Absent means they are ignored; off in
   * production until the privacy notice describes them.
   */
  talkSetup?: boolean;
  /**
   * Whether Vela may look at a photo going into the box and draft questions about it for the person
   * adding it (ADR-61, `PHOTO_QUESTION_AI`). Absent means not; off in production until the privacy
   * notice says the AI sees box photos.
   */
  photoQuestionAi?: boolean;
  /**
   * Care (ADR-63, `CARE`): Vela notices everyday needs she states, under her own yes, and her family
   * takes care of them from Today. Absent means not; off in production until privacy-notice v18.
   */
  care?: boolean;
  /**
   * Whether a noticed need waits for the founder's review before the family sees it (`CARE_REVIEW`).
   * Absent means it does: only an explicit false sends needs straight to the family.
   */
  careReview?: boolean;
  /**
   * Whether her morning carries no buttons and an unanswered morning gets the check-in, whose "Not
   * okay" tells her organisers at once (ADR-54, `CHECK_IN`). Absent means not.
   */
  checkIn?: boolean;
  /**
   * Suggestions are written where the app's API is served (ADR-29, ADR-44): nightly, and on the
   * spot for an evening prompt or a morning that has none yet. Absent means not.
   */
  suggestions?: boolean;
  telegramBotUsername: string;
  /** The LINE Official Account's basic id (`@…`) a LINE invite link opens; null while LINE is off. */
  lineBasicId: string | null;
  /** The founder's chat with the bot; `null` sends no admin messages. */
  adminConversationId: string | null;
  environment: "development" | "staging" | "production";
  /** The regions whose database exists in this environment; the pilot has apac only. */
  regions: readonly Region[];
  /** The Worker's public origin; admin links are publicBaseUrl + "/admin/...". */
  publicBaseUrl: string;
  /** The privacy notice URL per language; a language without its own notice carries the English URL. */
  privacyNoticeUrls: Record<Lang, string>;
  /**
   * The version line of the notices those URLs serve (`privacy-notice.v1`): the text version of a
   * `privacy_notice` consent tapped in the family group (flows §3.3), which must name the notice
   * the adult actually read, so it comes from the notices rather than from a constant here.
   */
  privacyNoticeVersion: string;
  /**
   * Whether understanding keeps her dated plans as memory facts for reminders (spec §12, `MEMORY`).
   * Off in production until the privacy notice names memory and counsel has answered on health
   * words (data map row 29); a plan is then not kept at all.
   */
  memory: boolean;
  /** Author memories (`RICH_MEMORIES`, privacy-notice v7); absent means off. On in development and
   * staging only; pinned off in production by apps/worker/src/wrangler-config.test.ts. */
  richMemories?: boolean;
  /**
   * Memory suggestions from her ordinary answers (`MEMORY_DISCOVERY`, memory-discovery.ts): only with
   * `richMemories` too. Absent means off; on in development and staging (founder, 23 Oct 2026), off in
   * production, pinned by apps/worker/src/wrangler-config.test.ts.
   */
  memoryDiscovery?: boolean;
  /**
   * Stories gathered from her memories (`MEMORY_STORIES`, stories.ts, ADR-51): only with
   * `memoryDiscovery` and the book. Absent means off; off in production until the notice describes
   * it, pinned by apps/worker/src/wrangler-config.test.ts.
   */
  memoryStories?: boolean;
  /**
   * Whether her answers to a story ask are kept in the family book beyond 30 days (ADR-39, `BOOK`).
   * Off in production until the privacy notice describes the book: version 1 says it comes later.
   */
  book: boolean;
}

export interface Deps {
  db: VelaDatabase;
  clock: Clock;
  logger: Logger;
  random: Random;
  queues: {
    outbound: JobQueue<OutboundJob>;
    media: JobQueue<MediaJob>;
    understand: JobQueue<UnderstandJob>;
  };
  scheduler: MemberScheduler;
  /**
   * Vela's own storage, or `null` while the Worker's `MEDIA_STORAGE` is "off" (decision M,
   * 2026-09-20). With `null` nothing is copied out of the channel: a media row keeps the provider
   * file id it arrived with and no storage key, the bytes a transcription needs are fetched from
   * the channel each time, and retention has no object to delete.
   */
  media: MediaStore | null;
  channels: ChannelRegistry;
  /** Expo's push service, or `null` while `PUSH_SEND` is "off" (ADR-34). */
  push: PushPort | null;
  ai: Ai;
  stt: Stt;
  heartbeat: Heartbeat;
  config: Config;
}
