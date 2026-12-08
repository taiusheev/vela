/**
 * Everything the platform hands each Worker: the vars in its wrangler config, the secrets in
 * `.dev.vars` (locally) or the Worker's own secrets in its account, and the bindings.
 *
 * Secrets are typed `string | undefined` because a missing one only shows up at runtime;
 * `src/config.ts` refuses to build anything until each is present and says which is missing.
 */
import type { InboundEvent } from "@vela/contracts";
import type { MediaJob, OutboundJob, UnderstandJob } from "@vela/services";
import type { ReconcileHeartbeat } from "./heartbeat.ts";
import type { MemberScheduler } from "./scheduler.ts";
import type { AccountWriteLimiter } from "./write-limit.ts";

/**
 * What the LINE webhook hands the inbound queue (05 §5.10): one webhook's events, in the order LINE
 * sent them, for one call of `handleInbound`. The adapter has already dropped the family's ordinary
 * group messages, so they never reach the queue.
 */
export interface InboundJob {
  readonly type: "handle_inbound";
  readonly events: InboundEvent[];
}

/** What both Workers are given: the environment, the admin origin, and the admin's reach. */
interface SharedEnv {
  /** AES-256-GCM content key shared by this environment's pilot and admin Workers (ADR-38). */
  readonly CONTENT_KEY_V1?: string;
  readonly ENVIRONMENT: string;
  /**
   * The admin Worker's origin. The pilot Worker puts it in front of `/admin/...` in the links of
   * admin messages; the admin Worker accepts a form only from it.
   */
  readonly PUBLIC_BASE_URL: string;
  /**
   * Where AI calls go: "anthropic", "openai", or "off", when none is made (`config.ts`, `readAiProvider`).
   * The same in both Workers of an environment; production refuses "off".
   */
  readonly AI_PROVIDER: string;
  /** Read only while `AI_PROVIDER` is "anthropic", and required then. */
  readonly ANTHROPIC_API_KEY?: string;
  /** Read only while `AI_PROVIDER` is "openai", and required then. */
  readonly OPENAI_API_KEY?: string;
  /**
   * "on" or "off": whether this environment speaks LINE (05 §5.10; `config.ts`, `readLineSwitch`).
   * The same in both Workers of an environment; "off" everywhere until the staging loop (05 §8).
   */
  readonly LINE_CHANNEL: string;
  /**
   * The Official Account's basic id, `@` and its characters, which a LINE invite link opens.
   * Absent where LINE is off, and required where it is on.
   */
  readonly LINE_BOT_BASIC_ID?: string;

  readonly HYPERDRIVE: Hyperdrive;
  readonly MEMBER_SCHEDULER: DurableObjectNamespace<MemberScheduler>;
  readonly OUTBOUND_QUEUE: Queue<OutboundJob>;
}

/**
 * The pilot Worker `vela` (wrangler.jsonc): webhooks, notices, the media LINE fetches, queues, cron,
 * the scheduler, the heartbeat, and the API under /v1.
 */
export interface PilotEnv extends SharedEnv {
  /** Reviewed request-only drafting experiment. Absent/off everywhere until evaluated. */
  readonly PERSONAL_QUESTION_DRAFTS?: string;
  readonly PERSONAL_QUESTION_PROFILES?: string;
  /** Optional usage analytics. Absent is off. Public project token, never a personal API key. */
  readonly SITE_ANALYTICS?: string;
  readonly POSTHOG_PROJECT_TOKEN?: string;
  readonly POSTHOG_REGION?: string;
  /** Endpoint-specific Svix signing key for verified Clerk account deletion events. */
  readonly CLERK_WEBHOOK_SIGNING_SECRET?: string;
  /** Opt-in closed trial; absent is off. Participant IDs belong in a private Worker secret. */
  readonly PILOT_ADMISSION?: string;
  readonly PILOT_TELEGRAM_ALLOWLIST?: string;
  /** ADR-52: `on` admits the families the founder approves on the admin page, on any messenger. */
  readonly PILOT_FAMILY_APPROVAL?: string;
  /** The closed test's languages, `en` or `en,zh-TW`; English alone when unset. */
  readonly PILOT_LANGUAGES?: string;
  /**
   * `PILOT_APP_SETUP` (ADR-52 amended, 5 November 2026): "on" lets a closed-test organiser set their
   * family up in the app (onboarding v2) instead of in Telegram or LINE. The family then waits for
   * the founder's approval like any other. Absent or "off" keeps setup in the messenger. Off in
   * production until the app that sets families up is on phones; pinned in
   * src/wrangler-config.test.ts.
   */
  readonly PILOT_APP_SETUP?: string;
  // Vars.
  readonly TELEGRAM_BOT_USERNAME: string;
  readonly PRIVACY_NOTICE_URL_EN: string;
  readonly PRIVACY_NOTICE_URL_ZH_TW: string;
  /** The regions whose database exists in this environment, comma separated; the pilot is `apac`. */
  readonly REGIONS: string;
  /**
   * Where media is kept: "r2", or "off", when no copy is made (`config.ts`, `readMediaStorage`).
   * Production refuses "off". Only this Worker stores media, so the admin Worker has no such var.
   */
  readonly MEDIA_STORAGE: string;
  /** "on" or "off": whether this Worker serves the API under /v1 (ADR-29). Production is "off". */
  readonly API_V1: string;
  /**
   * The Clerk Frontend API origin session tokens are verified against; read only while `API_V1` is
   * "on", and absent in production while it is "off".
   */
  readonly CLERK_ISSUER?: string;
  /**
   * This Worker's own origin, which the signed media URLs LINE fetches start with (05 §5.10). Read
   * only while `LINE_CHANNEL` is "on", and required to be an https origin then.
   */
  readonly PILOT_PUBLIC_URL?: string;
  /**
   * The public website's custom domain, without scheme (`site-host.ts`): that address serves only
   * the website, `www.` redirects to it, and it is the one address search engines may index.
   */
  readonly SITE_HOST?: string;
  /**
   * The other deployed environment's public `/healthz` (technical plan 2.3; `config.ts`,
   * `readPeerHealthz`), which each 15-minute reconcile reads: staging names production's and
   * production names staging's, so each is watched from the other's Cloudflare account. Development
   * names none.
   */
  readonly PEER_HEALTHZ_URL?: string;
  /**
   * Where pushes go (ADR-34; `config.ts`, `readPushSend`): "expo", Expo's push service, or "off",
   * when none is made or sent while devices are still registered. "off" in every environment until
   * the founder has set up Expo, Firebase and, for iPhones, Apple.
   */
  readonly PUSH_SEND: string;
  readonly NOTIFICATION_CONTROLS?: string;
  /** "on" or "off": whether her dated plans are kept for reminders (spec §12). Production is "off". */
  readonly MEMORY: string;
  /** "on" or "off": whether stories are kept in the family book (ADR-39). Production is "off". */
  readonly BOOK: string;
  /**
   * "on" or "off" (absent is "off"): whether the weekly read is drafted with the founder's reading of
   * what may lie beneath the week's words and each organiser's feedback on their own messages
   * (ADR-48). Production is "off" until the founder has told the family it applies to.
   */
  readonly WEEKLY_INSIGHT?: string;
  /**
   * "on" or "off" (absent is "off"): whether Vela itself asks the people nearby who said yes to look
   * in when nobody acted on a quiet morning's first notice (ADR-60). Production is "off" until the
   * privacy notice and the contacts' consent say Vela may.
   */
  readonly NEARBY_AUTO_ASK?: string;
  /**
   * "on" or "off" (absent is "off"): whether the weekly read goes to the organisers as soon as it is
   * drafted. Production is "off" while the privacy notice promises the founder checks each read.
   */
  readonly WEEKLY_READ_AUTO_SEND?: string;
  /** New report purpose; independent off switch, approved notice and explicit family roster. */
  readonly WEEKLY_SUPPORT?: string;
  readonly WEEKLY_SUPPORT_NOTICE?: string;
  readonly WEEKLY_SUPPORT_FAMILIES?: string;
  /**
   * "on" or "off" (absent is "off"): whether an organiser may have Vela's suggestion sent in their
   * name on a morning nobody wrote for. "on" everywhere since privacy-notice.v5 describes it.
   */
  readonly SEND_AS_ME?: string;
  /**
   * `PHOTO_BOX` (ADR-58): "on" keeps the family's photo box and turns its photos into her free
   * mornings. Absent or "off" does not. On in development and staging, off in production until the
   * privacy notice describes the box; pinned in src/wrangler-config.test.ts.
   */
  readonly PHOTO_BOX?: string;
  /**
   * `PHOTO_QUESTION_AI` (ADR-61): "on" lets Vela look at a photo going into the box and draft
   * questions about it for the person adding it. Absent or "off" does not. On in development and
   * staging, off in production until the privacy notice says the AI sees box photos; pinned in
   * src/wrangler-config.test.ts.
   */
  readonly PHOTO_QUESTION_AI?: string;
  /**
   * `CARE` (ADR-63): "on" lets Vela notice everyday needs she states plainly, under her own yes, and
   * her family take care of them from Today. On in development and staging, off in production until
   * privacy-notice v18 and consent-script v9 are approved and families told; pinned in
   * src/wrangler-config.test.ts.
   */
  readonly CARE?: string;
  /**
   * `CARE_REVIEW` (ADR-63): absent or "on" holds each noticed need for the founder's review on
   * /admin/care before her family sees it; "off" sends it straight to the family. On everywhere.
   */
  readonly CARE_REVIEW?: string;
  /**
   * `TALK_SETUP` (onboarding v2): "on" lets setup ask "How do you and Mom talk?" and keeps the
   * answers: how often they talk, and what Vela should never bring up, which code then keeps out of
   * her questions. Absent or "off" does not. On in development and staging, off in production until
   * the privacy notice describes it; pinned in src/wrangler-config.test.ts.
   */
  readonly TALK_SETUP?: string;
  /**
   * `CHECK_IN` (ADR-54): "on" sends her morning without buttons and, when it is unanswered at the
   * repeat, a check-in whose "Not okay" tells her organisers at once. Absent or "off" does not.
   */
  readonly CHECK_IN?: string;
  /**
   * `RICH_MEMORIES`: "on" offers each signed-in person their own memories in the app (permission,
   * suggestions, keeping, removal, turn off and clear; privacy-notice v7 wording). Absent or "off"
   * leaves those routes absent. Pinned off in production until the notice is live.
   */
  readonly RICH_MEMORIES?: string;
  /**
   * `MEMORY_DISCOVERY`: "on" lets understood, screened, ordinary answers be sent to `memory_pick` for
   * the author's private memory suggestions (only with RICH_MEMORIES on). On in development and
   * staging, off in production; pinned in src/wrangler-config.test.ts.
   */
  readonly MEMORY_DISCOVERY?: string;
  /**
   * `MEMORY_STORIES`: "on" gathers her memories into stories with `story_weave` (ADR-51; only with
   * MEMORY_DISCOVERY and BOOK on). On in development and staging, off in production; pinned in
   * src/wrangler-config.test.ts.
   */
  readonly MEMORY_STORIES?: string;

  // Secrets (.dev.vars.example lists them all).
  readonly TELEGRAM_BOT_TOKEN?: string;
  readonly TELEGRAM_WEBHOOK_SECRET?: string;
  readonly DEEPGRAM_API_KEY?: string;
  /** The founder's personal chat with the bot; left out on a laptop, which sends no admin messages. */
  readonly ADMIN_CONVERSATION_ID?: string;
  /**
   * Clerk's secret key, for the live session check on every API write. Required outside development
   * while `API_V1` is "on"; a laptop without it serves the API's reads only.
   */
  readonly CLERK_SECRET_KEY?: string;
  /**
   * The LINE channel's secret, which keys each webhook's signature, and its long-lived access token.
   * Read only while `LINE_CHANNEL` is "on", and required then.
   */
  readonly LINE_CHANNEL_SECRET?: string;
  readonly LINE_CHANNEL_ACCESS_TOKEN?: string;
  /**
   * The key of the signature in each media URL (`media-route.ts`): 32 random bytes, generated and
   * never typed. Read only while `LINE_CHANNEL` is "on", and required then.
   */
  readonly MEDIA_URL_SECRET?: string;
  /**
   * The access token Expo's Enhanced Push Security asks every send and receipt check to carry. Read
   * only while `PUSH_SEND` is "expo", and required then.
   */
  readonly EXPO_ACCESS_TOKEN?: string;

  // Bindings.
  readonly MEDIA_QUEUE: Queue<MediaJob>;
  readonly UNDERSTAND_QUEUE: Queue<UnderstandJob>;
  /**
   * The LINE webhook's queue, `vela-inbound`. Optional, because a binding to a queue that does not
   * exist fails the deploy: development binds it, where the queue is local, and a deployed
   * environment binds it only once its `LINE_CHANNEL` is "on", which `config.ts` refuses without it.
   */
  readonly INBOUND_QUEUE?: Queue<InboundJob>;
  /**
   * Optional, because an environment whose `MEDIA_STORAGE` is "off" binds no bucket: binding one
   * that does not exist would fail its deploy. `deps.ts` builds the media port only when it is
   * bound, and refuses to start while `MEDIA_STORAGE` is "r2" and it is not.
   */
  readonly MEDIA_BUCKET?: R2Bucket;
  /** The one object that records when reconciliation last finished, for `/healthz`. */
  readonly RECONCILE_HEARTBEAT: DurableObjectNamespace<ReconcileHeartbeat>;
  /**
   * 120 API requests a minute per client address (per /64 for IPv6), checked after the
   * configuration check and the off switch and before the app (wrangler `ratelimits`). Optional,
   * because production binds none while its `API_V1` is "off"; `readApiConfig` refuses to serve the
   * API outside development without it.
   */
  readonly API_IP_LIMIT?: RateLimit;
  /**
   * 20 API writes a minute per account, before the live session check calls Clerk: one
   * `AccountWriteLimiter` object per Clerk subject (`write-limit.ts`). Optional, and required
   * outside development by `readApiConfig`, as `API_IP_LIMIT` is.
   */
  readonly ACCOUNT_WRITE_LIMITER?: DurableObjectNamespace<AccountWriteLimiter>;
}

/**
 * The admin Worker `vela-admin` (wrangler.admin.jsonc): the admin pages and forms, behind
 * Cloudflare Access. Its scheduler binding reaches the `MemberScheduler` class in the pilot Worker.
 */
export interface AdminEnv extends SharedEnv {
  /**
   * The pilot Worker's bot in the same environment: the link `create_invite` sends an organiser
   * opens a chat with it.
   */
  readonly TELEGRAM_BOT_USERNAME: string;
  /** The Cloudflare Access team domain, `<team>.cloudflareaccess.com`. */
  readonly ACCESS_TEAM_DOMAIN?: string;
  /** The audience tag of the Access application that covers this Worker. */
  readonly ACCESS_AUD?: string;
}
