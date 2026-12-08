import {
  AddNearby,
  AddToPhotoBox,
  ApiAccountDeleted,
  ApiAccountPatch,
  ApiAccountProfile,
  ApiAway,
  ApiBook,
  ApiBookKept,
  ApiBookRemoved,
  ApiCapabilities,
  ApiCare,
  ApiCareActed,
  ApiCareAsked,
  ApiComposedAsk,
  ApiCreatedFamily,
  ApiDeceased,
  ApiDeviceMember,
  ApiDeviceMessages,
  ApiDeviceRemoved,
  ApiDeviceSetUp,
  ApiEditedAsk,
  type ApiErrorBody,
  ApiExchangePage,
  ApiExchangeSummary,
  ApiFamily,
  ApiFamilyPlan,
  ApiIdempotencyKey,
  ApiKeepSuggestionDismissed,
  ApiLeft,
  ApiLinkChallenge,
  ApiLinkCompleteInput,
  ApiLinkOutcome,
  ApiLinkRequestInput,
  ApiLinkStartInput,
  ApiLinkStatus,
  ApiLookInAsk,
  ApiMe,
  ApiMemberPause,
  ApiMorningPreferences,
  ApiNearbyContact,
  ApiNearbyInvite,
  ApiNearbyRemoved,
  ApiParentConnection,
  ApiParentLink,
  ApiPersonalQuestionDraft,
  ApiPhotoBox,
  ApiPhotoBoxPhoto,
  ApiPhotoBoxRemoved,
  ApiPhotoQuestionDrafts,
  ApiPlannedQuestions,
  ApiPrecision,
  ApiPushDevice,
  ApiPushDeviceRemoved,
  ApiQuestionProfile,
  ApiQuestionProfileForgotten,
  ApiQuestionProfileSaved,
  ApiQuietNotice,
  ApiQuietState,
  ApiReminder,
  ApiReminderDone,
  ApiReminders,
  ApiReply,
  ApiToday,
  ApiTrial,
  ApiUploadedMedia,
  ApiUploadedVoice,
  ApiUser,
  ApiWeeklyRead,
  ApiWeeklyReadList,
  ApiWeeklyReadOpened,
  ApiWithdrawn,
  AskCare,
  AskToLookIn,
  CareActionInput,
  ChangePhotoBoxPhoto,
  ComposeAsk,
  ComposeReply,
  CreateFamily,
  CreateReminder,
  DeleteAccount,
  DeviceWrite,
  DismissKeepSuggestion,
  DraftPersonalQuestion,
  DraftPhotoQuestions,
  EditAsk,
  EndAway,
  FinishReminder,
  ForgetQuestionProfile,
  InviteNearby,
  KeepBookEntry,
  KeptMemoryPage,
  type Lang,
  LeaveFamily,
  MarkDeceased,
  type MediaUnavailableReason,
  MemberLight,
  MemoryCandidatePage,
  MemoryDismissed,
  MemoryKeepChoice,
  MemoryKept,
  MemoryNoInput,
  MemoryPermissionAnswered,
  MemoryPermissionChoice,
  MemoryPermissionPrepare,
  MemoryPermissionPrepared,
  MemoryPermissionPreview,
  MemoryPermissionState,
  MemoryRemoved,
  MemoryShareChoice,
  MemorySharePrepared,
  MemorySharePreview,
  MemoryShareRecipients,
  MemoryShareSaved,
  MemoryShareStop,
  MemoryShareStopped,
  MemorySharingView,
  MemoryWithdrawn,
  OpenWeeklyRead,
  ParentLinkRequest,
  PauseMember,
  QuietAction,
  QuietUseful,
  RegisterPushDevice,
  RemoveBookEntry,
  RemoveNearby,
  RemovePhotoBoxPhoto,
  RemovePushDevice,
  SaveQuestionProfile,
  SetAway,
  SetMorningPreferences,
  SharedKeptMemoryPage,
  StartTrial,
  SupportNoInput,
  SupportPermissionChoice,
  SupportPrepared,
  SupportPresentation,
  SupportRemoveChoice,
  SupportReport,
  SupportReviewChoice,
  SupportWriteResult,
  WithdrawAsk,
} from "@vela/contracts";
import type { Member, VelaDatabase } from "@vela/db";
import {
  AlreadyOrganiserError,
  type ApiFamilyDeps,
  ApiIdempotencyError,
  type ApiNudges,
  AskDayTakenError,
  AskPhotoMissingError,
  AskVoiceMissingError,
  AwayRefusedError,
  type actOnCareNeed,
  type addApiNearby,
  type addToApiPhotoBox,
  type answerMemoryPermission,
  type answerWeeklySupportPermission,
  type askApiToLookIn,
  type askCareConsent,
  type authorizeFamilyAccess,
  type Clock,
  type cancelAccountLink,
  type changeApiPhotoBoxPhoto,
  type completeAccountLink,
  type composeApiAsk,
  type confirmMemorySharing,
  type createApiFamily,
  type createApiReminder,
  type createMemorySharingPresentation,
  type DeviceAlerts,
  type disableApiAccount,
  type dismissApiSuggestion,
  type dismissMemoryCandidate,
  type draftApiPersonalQuestion,
  type draftPhotoQuestions,
  type editApiAsk,
  type endApiAway,
  errorLabel,
  FactMissingError,
  type finishApiReminder,
  type forgetApiQuestionProfile,
  type inviteApiNearby,
  type keepApiAnswer,
  type keepBoxPhotoStored,
  type keepMemoryCandidate,
  type Logger,
  LookInRefusedError,
  type leaveApiFamily,
  lineInviteLink,
  type listApiWeeklyReads,
  type loadAccountLinkStatus,
  type loadApiBook,
  type loadApiCare,
  type loadApiExchange,
  type loadApiExchanges,
  type loadApiFamily,
  type loadApiFamilyPlan,
  type loadApiLights,
  type loadApiMe,
  type loadApiMorningPreferences,
  type loadApiParentConnection,
  type loadApiPhotoBox,
  type loadApiPlannedQuestions,
  type loadApiPrecision,
  type loadApiQuestionProfile,
  type loadApiQuiet,
  type loadApiReminders,
  type loadApiToday,
  type loadApiWeeklyRead,
  type loadDeviceMessages,
  type loadKeptMemories,
  type loadMemoryCandidates,
  type loadMemoryPermission,
  type loadMemoryPermissionPresentation,
  type loadMemorySharingPresentation,
  type loadMemorySharingView,
  type loadSharedKeptMemories,
  type loadWeeklySupportPresentation,
  type loadWeeklySupportReport,
  MAX_VOICE_BYTES,
  MediaRefusedError,
  type MediaStore,
  MemberChangeRefusedError,
  type markApiDeceased,
  type markApiQuietUseful,
  type memberOfDeviceToken,
  NearbyInviteRefusedError,
  NearbyRefusedError,
  type openApiWeeklyRead,
  PhotoBoxRefusedError,
  type PilotAdmission,
  type pauseApiMember,
  type pilotAccountAwaitsFamily,
  type pilotApiAccountAllowed,
  pilotSpeaks,
  type prepareMemoryPermission,
  type prepareWeeklySupportPermission,
  type provisionApiAccount,
  QuestionProfileChangedError,
  QuietUsefulRefusedError,
  type Random,
  ReplyRefusedError,
  type readApiMedia,
  type readDeviceMedia,
  type registerApiPushDevice,
  type removeApiBookEntry,
  type removeApiDevice,
  type removeApiNearby,
  type removeApiPushDevice,
  type removeFromApiPhotoBox,
  type removeKeptMemory,
  type removeWeeklySupportReview,
  type replyToApiExchange,
  type resolveApiQuiet,
  type reviewWeeklySupport,
  runAfterCommit,
  type SessionIdentity,
  type saveApiQuestionProfile,
  type setApiAway,
  type setApiMorningPreferences,
  type setUpApiDevice,
  type shareApiParentLink,
  type startAccountLink,
  type startApiTrial,
  type stopSharingMemory,
  type stopWeeklySupport,
  TrialRefusedError,
  type updateApiAccount,
  type uploadApiMedia,
  type uploadApiVoice,
  VelaError,
  type WeeklySupportConfig,
  WeeklySupportForbiddenError,
  WithdrawTooLateError,
  type withdrawApiAsk,
  type withdrawOwnMemoryConsent,
} from "@vela/services";
import { type Context, Hono, type MiddlewareHandler } from "hono";
import {
  type ApiSecurityEnv,
  createApiAuthentication,
  createFamilyAuthorization,
  withApiErrorNoStore,
} from "./api-security.ts";
import {
  M4A_CONTENT_TYPE,
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_READ_MS,
  MAX_UPLOAD_READS,
  readUploadBody,
  uploadHeaders,
} from "./api-upload.ts";
import {
  type ClerkUserDeleter,
  type SessionActivityChecker,
  SessionVerificationUnavailable,
  type SessionVerifier,
} from "./session.ts";

export interface ApiReadServices {
  loadApiMe: typeof loadApiMe;
  loadApiMorningPreferences: typeof loadApiMorningPreferences;
  loadApiFamilyPlan: typeof loadApiFamilyPlan;
  loadApiLights: typeof loadApiLights;
  loadApiToday: typeof loadApiToday;
  loadApiFamily: typeof loadApiFamily;
  loadApiBook: typeof loadApiBook;
  loadApiReminders: typeof loadApiReminders;
  loadApiCare: typeof loadApiCare;
  loadApiPhotoBox: typeof loadApiPhotoBox;
  loadApiExchange: typeof loadApiExchange;
  loadApiPlannedQuestions: typeof loadApiPlannedQuestions;
  loadApiExchanges: typeof loadApiExchanges;
  loadApiQuiet: typeof loadApiQuiet;
  loadApiWeeklyRead: typeof loadApiWeeklyRead;
  listApiWeeklyReads: typeof listApiWeeklyReads;
  loadApiPrecision: typeof loadApiPrecision;
  memberOfDeviceToken: typeof memberOfDeviceToken;
  loadDeviceMessages: typeof loadDeviceMessages;
  authorizeFamilyAccess: typeof authorizeFamilyAccess;
  readApiMedia: typeof readApiMedia;
  readDeviceMedia: typeof readDeviceMedia;
}

export interface ApiWriteServices {
  provisionApiAccount: typeof provisionApiAccount;
  updateApiAccount: typeof updateApiAccount;
  composeApiAsk: typeof composeApiAsk;
  replyToApiExchange: typeof replyToApiExchange;
  createApiFamily: typeof createApiFamily;
  shareApiParentLink: typeof shareApiParentLink;
  resolveApiQuiet: typeof resolveApiQuiet;
  pauseApiMember: typeof pauseApiMember;
  setApiMorningPreferences: typeof setApiMorningPreferences;
  leaveApiFamily: typeof leaveApiFamily;
  setApiAway: typeof setApiAway;
  editApiAsk: typeof editApiAsk;
  withdrawApiAsk: typeof withdrawApiAsk;
  markApiDeceased: typeof markApiDeceased;
  endApiAway: typeof endApiAway;
  startApiTrial: typeof startApiTrial;
  openApiWeeklyRead: typeof openApiWeeklyRead;
  addApiNearby: typeof addApiNearby;
  setUpApiDevice: typeof setUpApiDevice;
  removeApiDevice: typeof removeApiDevice;
  removeApiNearby: typeof removeApiNearby;
  uploadApiMedia: typeof uploadApiMedia;
  uploadApiVoice: typeof uploadApiVoice;
  askApiToLookIn: typeof askApiToLookIn;
  removeApiBookEntry: typeof removeApiBookEntry;
  keepApiAnswer: typeof keepApiAnswer;
  dismissApiSuggestion: typeof dismissApiSuggestion;
  createApiReminder: typeof createApiReminder;
  finishApiReminder: typeof finishApiReminder;
  askCareConsent: typeof askCareConsent;
  actOnCareNeed: typeof actOnCareNeed;
  addToApiPhotoBox: typeof addToApiPhotoBox;
  changeApiPhotoBoxPhoto: typeof changeApiPhotoBoxPhoto;
  removeFromApiPhotoBox: typeof removeFromApiPhotoBox;
  keepBoxPhotoStored: typeof keepBoxPhotoStored;
  markApiQuietUseful: typeof markApiQuietUseful;
  inviteApiNearby: typeof inviteApiNearby;
  registerApiPushDevice: typeof registerApiPushDevice;
  removeApiPushDevice: typeof removeApiPushDevice;
}

export interface ApiRuntime {
  questionProfiles?: {
    saving: boolean;
    config: Parameters<typeof saveApiQuestionProfile>[0]["config"];
    load: typeof loadApiQuestionProfile;
    save: typeof saveApiQuestionProfile;
    forget: typeof forgetApiQuestionProfile;
  };
  /** Vela's drafts of a question about a box photo (ADR-61), only where `PHOTO_QUESTION_AI` is on. */
  photoQuestions?: {
    draft: typeof draftPhotoQuestions;
    ai: Parameters<typeof draftPhotoQuestions>[0]["ai"];
  };
  personalQuestions?: {
    draft: typeof draftApiPersonalQuestion;
    ai: Parameters<typeof draftApiPersonalQuestion>[0]["ai"];
    config: Parameters<typeof draftApiPersonalQuestion>[0]["config"];
  };
  weeklySupport?: {
    config: WeeklySupportConfig;
    services: {
      loadWeeklySupportReport: typeof loadWeeklySupportReport;
      loadWeeklySupportPresentation: typeof loadWeeklySupportPresentation;
      prepareWeeklySupportPermission: typeof prepareWeeklySupportPermission;
      answerWeeklySupportPermission: typeof answerWeeklySupportPermission;
      stopWeeklySupport: typeof stopWeeklySupport;
      reviewWeeklySupport: typeof reviewWeeklySupport;
      removeWeeklySupportReview: typeof removeWeeklySupportReview;
    };
  };
  /** Unconfigured in EVERY actual runtime. Future activation needs reviewed notice/fresh consent.
   * Keep configured for free reads/stop if new processing is later disabled; never a paid gate. */
  memorySharing?: {
    config: Parameters<typeof confirmMemorySharing>[0]["config"];
    services: {
      loadMemorySharingView: typeof loadMemorySharingView;
      loadMemorySharingPresentation: typeof loadMemorySharingPresentation;
      loadSharedKeptMemories: typeof loadSharedKeptMemories;
      createMemorySharingPresentation: typeof createMemorySharingPresentation;
      confirmMemorySharing: typeof confirmMemorySharing;
      stopSharingMemory: typeof stopSharingMemory;
    };
  };
  /** The author's own memories: permission, suggestions, keeping, removal and withdrawal.
   * Unconfigured in EVERY actual runtime until the notice naming this purpose is approved.
   * Removal and withdrawal stay available when new processing is off; never a paid gate. */
  memories?: {
    config: Parameters<typeof keepMemoryCandidate>[0]["config"];
    services: {
      loadMemoryPermission: typeof loadMemoryPermission;
      loadMemoryPermissionPresentation: typeof loadMemoryPermissionPresentation;
      prepareMemoryPermission: typeof prepareMemoryPermission;
      answerMemoryPermission: typeof answerMemoryPermission;
      withdrawOwnMemoryConsent: typeof withdrawOwnMemoryConsent;
      loadMemoryCandidates: typeof loadMemoryCandidates;
      dismissMemoryCandidate: typeof dismissMemoryCandidate;
      keepMemoryCandidate: typeof keepMemoryCandidate;
      loadKeptMemories: typeof loadKeptMemories;
      removeKeptMemory: typeof removeKeptMemory;
      /** What other members named the reader to read (a parent sharing from her chat included). */
      loadSharedKeptMemories: typeof loadSharedKeptMemories;
    };
  };
  parentConnection?: typeof loadApiParentConnection;
  capabilities?: ApiCapabilities;
  /**
   * Whether an organiser may have Vela's suggestion sent in their name (`SEND_AS_ME`, first test
   * 16 Oct 2026). Absent means not: the switch reads unavailable and turning it on is 400.
   */
  sendAsMe?: boolean;
  admission?: {
    config: PilotAdmission;
    permitsAccount: typeof pilotApiAccountAllowed;
    /** Whether a refused account is only waiting for its family's approval; absent, never. */
    awaitsFamily?: typeof pilotAccountAwaitsFamily;
    /** The allowlist with the founder's admin-page roster added (ADR-45); absent, the allowlist. */
    withRoster?: (db: VelaDatabase, config: PilotAdmission) => Promise<PilotAdmission>;
    /**
     * Families may be set up in the app (onboarding v2), where the founder approves families
     * (ADR-52 amended): each then waits for approval like any other. Absent, setup stays in the
     * messenger.
     */
    appSetup?: boolean;
  };
  verifySession: SessionVerifier;
  /** Reads that answer in a member's own local day need the hour it is now. */
  now(): Date;
  openDatabase(): Promise<{ db: VelaDatabase; close(): Promise<void> }>;
  services: ApiReadServices;
  logger: Pick<Logger, "error">;
  writes?: {
    links?: {
      start: typeof startAccountLink;
      complete: typeof completeAccountLink;
      status?: typeof loadAccountLinkStatus;
      cancel?: typeof cancelAccountLink;
      requesterLabel?: (identity: SessionIdentity) => Promise<string>;
      telegramBotUsername: string;
      /** Vela's LINE account, where LINE is on: the link is offered there too (ADR-52). */
      lineBasicId?: string | null;
    };
    verifyActiveSession: SessionActivityChecker;
    clock: Clock;
    /**
     * Deleting one's account (ADR-43): Clerk's user first, then Vela's account. Without it
     * `POST /v1/me/delete` answers 404, as every write does without `writes`.
     */
    accounts?: {
      deleteClerkUser: ClerkUserDeleter;
      deleteAccount: typeof disableApiAccount;
    };
    services: ApiWriteServices;
    /**
     * Creating a family: a token source for her invite, and the bot and regions it needs. Without
     * it `POST /v1/families` answers 404, as every write does without `writes`.
     */
    families?: Pick<ApiFamilyDeps, "random" | "config">;
    /**
     * Setting her phone up for the parent surface (ADR-35): the token source. Without it the device
     * routes answer 404.
     */
    devices?: {
      random: Random;
      config: { privacyNoticeUrls: Record<Lang, string> };
    };
    /**
     * What a committed write left behind — rows to hand to the queue, members to wake — is carried out
     * through these. Without them nothing is lost: `reconcile` re-drives the rows and ticks the members.
     */
    nudges?: ApiNudges;
    /**
     * Where the founder is told when a phone leaving an account, or an organiser leaving, leaves a
     * family with no organiser who can be told, and whether pushes are sent here (ADR-34). Without
     * it the device routes record devices and Leave leaves, and neither writes an alert.
     */
    alerts?: DeviceAlerts;
  };
  /**
   * Where photos from the app are kept (ADR-33): the store, and a token source for the keys an
   * upload mints. Undefined where there is nowhere to keep them, and `mediaOff` says why: an upload
   * answers 503 with that reason, a photo read 404, and `GET /v1/me` says `photos: false`.
   */
  media?: { store: MediaStore; random: Random };
  /** Why `media` is undefined; "media_storage_off" when it is left out. */
  mediaOff?: MediaUnavailableReason;
  /**
   * Whether pushes are sent here (ADR-34, `PUSH_SEND` "expo"). `GET /v1/me` says so, and a phone
   * counts toward how an organiser is told only when it is true. Left out, pushes are off.
   */
  push?: boolean;
  notificationControls?: boolean;
}

interface RuntimeEnv {
  Variables: ApiSecurityEnv["Variables"] & {
    db: VelaDatabase;
    writeKey: string;
    writeInput: unknown;
    /** Her, on her own routes, as her phone's token names her (ADR-35). */
    deviceMember: Member;
    /** The closed pilot's roster for this request: the allowlist and the admin page's (ADR-45). */
    pilotAdmission: PilotAdmission | undefined;
  };
}

const NOT_FOUND: ApiErrorBody = {
  error: { code: "not_found", message: "Not found." },
};
/** The closed test's answer to an organiser whose new family the founder has not approved yet. */
/** The setup writes (and the reads they need) a family may make while it waits for approval. */
const WAITING_SETUP: readonly (readonly [string, RegExp])[] = [
  ["POST", /^\/v1\/me\/devices$/],
  ["POST", /^\/v1\/families\/[^/]+\/exchanges$/],
  ["POST", /^\/v1\/families\/[^/]+\/nearby$/],
  ["GET", /^\/v1\/families\/[^/]+\/members\/[^/]+\/morning$/],
  ["POST", /^\/v1\/families\/[^/]+\/members\/[^/]+\/morning$/],
  ["POST", /^\/v1\/families\/[^/]+\/members\/[^/]+\/question-profile\/save$/],
];

const FAMILY_WAITING: ApiErrorBody = {
  error: {
    code: "forbidden",
    message: "The family is waiting for approval.",
    details: { reason: "family_waiting" },
  },
};
/** `Authorization: Device <token>`: her phone's 43-character token (ADR-35). */
const DEVICE_AUTHORIZATION = /^Device ([A-Za-z0-9_-]{43})$/;
/** A media id as the read route takes one: a uuid, checked before any query. */
const MEDIA_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** An installation id as the device routes take one: a uuid, checked before the body is read. */
const INSTALLATION_ID = MEDIA_ID;
const FAMILY_NOT_FOUND: ApiErrorBody = {
  error: { code: "not_found", message: "Family not found." },
};
const INTERNAL: ApiErrorBody = {
  error: { code: "internal", message: "Internal server error." },
};
const UNAVAILABLE: ApiErrorBody = {
  error: { code: "unavailable", message: "Service temporarily unavailable." },
};

const INVALID: ApiErrorBody = {
  error: { code: "invalid", message: "Invalid request." },
};
const DAY_TAKEN: ApiErrorBody = {
  error: { code: "conflict", message: "That day already has an ask." },
};
const CONFLICT: ApiErrorBody = {
  error: { code: "conflict", message: "Request conflicts with an earlier operation." },
};
const RATE_LIMITED: ApiErrorBody = {
  error: { code: "rate_limited", message: "Too many requests." },
};
const UNAUTHENTICATED: ApiErrorBody = {
  error: { code: "unauthenticated", message: "Sign in required." },
};
/** What a refused photo is told, by `MediaRefusedError.reason` (ADR-33). */
const PHOTO_REFUSALS = {
  jpeg_only: "Only JPEG photos can be kept.",
  malformed: "That photo could not be read.",
  dimensions: "That photo is too large or too narrow.",
  photo_limit: "Too many photos for now.",
  m4a_only: "Only an .m4a recording can be kept.",
  voice_limit: "Too many voices for now.",
} as const;
/** What a refused photo box write is told, by `PhotoBoxRefusedError.reason` (ADR-58). */
const PHOTO_BOX_REFUSALS = {
  photo_missing: "That photo is no longer here.",
  in_box: "That photo is already in the photo box.",
  box_full: "The photo box is full.",
} as const;
const MAX_BODY_BYTES = 4096;
const JSON_CONTENT_TYPE = /^application\/json(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?\s*$/i;

type BodyResult = { ok: true; value: unknown } | { ok: false; status: 400 | 408 | 413 };
const MAX_BODY_READ_MS = 10_000;

function cancelBody(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  logger: Pick<Logger, "error">,
): void {
  void reader.cancel().catch((error: unknown) => {
    logger.error("api_body_cancel_failed", { error: errorLabel(error) });
  });
}

async function readWriteBody(request: Request, logger: Pick<Logger, "error">): Promise<BodyResult> {
  const length = request.headers.get("content-length");
  if (length !== null && /^\d+$/.test(length) && Number(length) > MAX_BODY_BYTES) {
    return { ok: false, status: 413 };
  }
  if (request.body === null) return { ok: false, status: 400 };
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    reader = request.body.getReader();
    const deadline = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), MAX_BODY_READ_MS);
    });
    const bytes = new Uint8Array(MAX_BODY_BYTES);
    let size = 0;
    for (let reads = 0; reads <= MAX_BODY_BYTES; reads++) {
      const chunk = await Promise.race([reader.read(), deadline]);
      if (chunk === null) {
        cancelBody(reader, logger);
        return { ok: false, status: 408 };
      }
      const { done, value } = chunk;
      if (done) {
        const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(
          bytes.subarray(0, size),
        );
        return { ok: true, value: JSON.parse(text) };
      }
      if (value.byteLength > MAX_BODY_BYTES - size) {
        cancelBody(reader, logger);
        return { ok: false, status: 413 };
      }
      if (reads === MAX_BODY_BYTES) {
        cancelBody(reader, logger);
        return { ok: false, status: 400 };
      }
      bytes.set(value, size);
      size += value.byteLength;
    }
  } catch {
    return { ok: false, status: 400 };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    reader?.releaseLock();
  }
  return { ok: false, status: 400 };
}

/** Any contract schema: the service parses the body again, so the middleware passes it on as is. */
interface WriteSchema {
  safeParse(value: unknown): { success: boolean; data?: unknown };
}

function validateWrite(
  schema: WriteSchema,
  logger: Pick<Logger, "error">,
): MiddlewareHandler<RuntimeEnv> {
  return async (c, next) => {
    const key = ApiIdempotencyKey.safeParse(c.req.header("Idempotency-Key"));
    if (!key.success) return c.json(INVALID, 400);
    const encoding = c.req.header("Content-Encoding");
    if (
      !JSON_CONTENT_TYPE.test(c.req.header("Content-Type") ?? "") ||
      (encoding !== undefined && encoding.toLowerCase() !== "identity")
    ) {
      return c.json(INVALID, 415);
    }
    const body = await readWriteBody(c.req.raw, logger);
    if (!body.ok) return c.json(INVALID, body.status);
    const input = schema.safeParse(body.value);
    if (!input.success) return c.json(INVALID, 400);
    c.set("writeKey", key.data);
    c.set("writeInput", input.data);
    await next();
    return c.res;
  };
}

/** The write is already durable. Keep queue delivery alive without delaying acceptance.
 * Local callers without a Worker lifetime still await it, so work is never fire-and-forget. */
async function handOffCommittedMessage(c: Context<RuntimeEnv>, work: Promise<void>): Promise<void> {
  let lifetime: Context<RuntimeEnv>["executionCtx"] | undefined;
  try {
    lifetime = c.executionCtx;
  } catch {
    // Hono's executionCtx getter throws outside a Worker request.
  }
  if (lifetime === undefined) await work;
  else lifetime.waitUntil(work);
}

export function createApiApp(runtime: ApiRuntime): Hono<RuntimeEnv> {
  const app = new Hono<RuntimeEnv>();
  const authenticate = createApiAuthentication<RuntimeEnv>(runtime.verifySession);
  const withDatabase: MiddlewareHandler<RuntimeEnv> = async (c, next) => {
    const handle = await runtime.openDatabase();
    try {
      c.set("db", handle.db);
      const admission = runtime.admission;
      // The roster the founder keeps on the admin page joins the private allowlist (ADR-45).
      const roster =
        admission === undefined
          ? undefined
          : admission.withRoster === undefined
            ? admission.config
            : await admission.withRoster(handle.db, admission.config);
      c.set("pilotAdmission", roster);
      const identity = c.get("session");
      const removal =
        (c.req.method === "POST" && c.req.path === "/v1/me/delete") ||
        c.req.path.endsWith("/left") ||
        c.req.path.endsWith("/remove") ||
        c.req.path.endsWith("/question-profile/forget") ||
        (c.req.method === "GET" &&
          /^\/v1\/families\/[^/]+\/members\/[^/]+\/question-profile$/.test(c.req.path)) ||
        c.req.path.endsWith("/sharing/stop") ||
        c.req.path.endsWith("/stop");
      if (
        admission !== undefined &&
        roster !== undefined &&
        !removal &&
        (identity === undefined || !(await admission.permitsAccount(handle.db, identity, roster)))
      ) {
        if (
          identity !== undefined &&
          admission.awaitsFamily !== undefined &&
          (await admission.awaitsFamily(handle.db, identity, roster))
        ) {
          // A family set up in the app finishes saving its own setup while it waits (ADR-52
          // amended): her first week, the people nearby, her morning and how the family talks.
          // Nothing reaches anyone before approval; the family's own routes still check the role.
          if (
            admission.appSetup === true &&
            WAITING_SETUP.some(
              ([method, route]) => c.req.method === method && route.test(c.req.path),
            )
          ) {
            await next();
            return;
          }
          return c.json(FAMILY_WAITING, 403);
        }
        return c.json(NOT_FOUND, 404);
      }
      await next();
      return;
    } finally {
      try {
        await handle.close();
      } catch (error) {
        runtime.logger.error("api_database_close_failed", { error: errorLabel(error) });
      }
    }
  };
  app.get("/v1/capabilities", (c) => {
    c.header("cache-control", "no-store");
    if (c.req.method === "HEAD") return c.json(NOT_FOUND, 404);
    return c.json(
      ApiCapabilities.parse({
        push: runtime.push === true,
        ...(runtime.capabilities ?? {
          pilot: false,
          telegram_first: false,
          english_only: false,
          memory: false,
          book: false,
          parent_app: true,
          billing: true,
        }),
        ...(runtime.personalQuestions !== undefined && runtime.writes !== undefined
          ? { personal_questions: true }
          : {}),
        ...(runtime.questionProfiles !== undefined ? { personal_question_profiles: true } : {}),
      }),
      200,
    );
  });

  app.onError(
    withApiErrorNoStore<RuntimeEnv>((error, c) => {
      if (error instanceof WeeklySupportForbiddenError)
        return c.json(
          {
            error: {
              code: "forbidden",
              message: "This report action is not available to this account.",
            },
          },
          403,
        );
      if (error instanceof ApiIdempotencyError) {
        if (error.code === "invalid") return c.json(INVALID, 400);
        if (error.code === "conflict") return c.json(CONFLICT, 409);
        if (error.code === "rate_limited") return c.json(RATE_LIMITED, 429);
        if (error.code === "unavailable") {
          runtime.logger.error("api_request_failed", { error: errorLabel(error) });
          return c.json(UNAVAILABLE, 503);
        }
      }
      if (error instanceof QuestionProfileChangedError)
        return c.json(
          {
            error: {
              code: "conflict",
              message: "Saved question choices changed.",
              details: { reason: "question_profile_changed" },
            },
          },
          409,
        );
      if (error instanceof AlreadyOrganiserError) {
        const running: ApiErrorBody = {
          error: {
            code: "conflict",
            message: "This account already runs a family.",
            details: { reason: "already_organiser" },
          },
        };
        return c.json(running, 409);
      }
      if (error instanceof QuietUsefulRefusedError) {
        const refused: ApiErrorBody = {
          error: {
            code: "conflict",
            message: "This morning is not settled yet.",
            details: { reason: error.reason },
          },
        };
        return c.json(refused, 409);
      }
      if (error instanceof LookInRefusedError || error instanceof NearbyInviteRefusedError) {
        const said = {
          settled: "This morning is already settled.",
          cannot_be_asked: "They have not said yes on Telegram, so they cannot be asked here.",
          already_listed: "They have already said yes.",
        } as const;
        const refused: ApiErrorBody = {
          error: {
            code: "conflict",
            message: said[error.reason],
            details: { reason: error.reason },
          },
        };
        return c.json(refused, 409);
      }
      if (error instanceof ReplyRefusedError) {
        const answer = {
          her_own: {
            code: "forbidden",
            message: "She cannot reply to her own exchange.",
            status: 403,
          },
          not_answered: { code: "conflict", message: "She has not answered yet.", status: 409 },
          // The voice or photo a reply names is gone, or not the replier's own in this family.
          voice_missing: {
            code: "not_found",
            message: "That voice is no longer here.",
            status: 404,
          },
          photo_missing: {
            code: "not_found",
            message: "That photo is no longer here.",
            status: 404,
          },
        } as const;
        const said = answer[error.reason];
        const refused: ApiErrorBody = {
          error: { code: said.code, message: said.message, details: { reason: error.reason } },
        };
        return c.json(refused, said.status);
      }
      if (error instanceof MemberChangeRefusedError) {
        const refused: ApiErrorBody = {
          error: {
            code: "conflict",
            message:
              error.reason === "last_organiser"
                ? "Someone else who organises the family has to be active first."
                : "A kept light is paused from her own chat.",
            details: { reason: error.reason },
          },
        };
        return c.json(refused, 409);
      }
      if (error instanceof NearbyRefusedError) {
        const refused: ApiErrorBody = {
          error: {
            code: "conflict",
            message:
              error.reason === "full"
                ? "Two people nearby is the most."
                : "Leave the number out: it is added with their yes.",
            details: { reason: error.reason },
          },
        };
        return c.json(refused, 409);
      }
      if (error instanceof TrialRefusedError) {
        const refused: ApiErrorBody = {
          error: {
            code: "conflict",
            message:
              error.reason === "not_answered_yet"
                ? "The trial starts after her first answer."
                : "Her light is not on.",
            details: { reason: error.reason },
          },
        };
        return c.json(refused, 409);
      }
      if (error instanceof AskDayTakenError) {
        const taken: ApiErrorBody = {
          error: {
            code: "conflict",
            message: DAY_TAKEN.error.message,
            details: {
              taken_by: error.conflict.taken_by,
              date_alternative: error.conflict.date_alternative,
            },
          },
        };
        return c.json(taken, 409);
      }
      if (error instanceof MediaRefusedError) {
        const refused: ApiErrorBody = {
          error: {
            code:
              error.reason === "photo_limit" || error.reason === "voice_limit"
                ? "rate_limited"
                : "invalid",
            message: PHOTO_REFUSALS[error.reason],
            details: { reason: error.reason },
          },
        };
        return c.json(
          refused,
          error.reason === "jpeg_only" || error.reason === "m4a_only"
            ? 415
            : error.reason === "photo_limit" || error.reason === "voice_limit"
              ? 429
              : 400,
        );
      }
      if (error instanceof WithdrawTooLateError) {
        // Her morning is prepared with this ask, or it was sent (spec §19).
        const refused: ApiErrorBody = {
          error: {
            code: "conflict",
            message: "Her morning already holds this ask.",
            details: { reason: "too_late" },
          },
        };
        return c.json(refused, 409);
      }
      if (error instanceof AwayRefusedError) {
        // A first day before her today, or a day past the 90 days an away may reach (spec §8).
        const refused: ApiErrorBody = {
          error: {
            code: "invalid",
            message: "An away starts today or later, and within 90 days.",
            details: { reason: "away_dates" },
          },
        };
        return c.json(refused, 400);
      }
      if (error instanceof PhotoBoxRefusedError) {
        const refused: ApiErrorBody = {
          error: {
            code: error.reason === "photo_missing" ? "not_found" : "conflict",
            message: PHOTO_BOX_REFUSALS[error.reason],
            details: { reason: error.reason },
          },
        };
        return c.json(refused, error.reason === "photo_missing" ? 404 : 409);
      }
      if (error instanceof FactMissingError) {
        // The fact is gone, past, not of the family, or about the caller (spec §12).
        const missing: ApiErrorBody = {
          error: {
            code: "not_found",
            message: "That is no longer coming up.",
            details: { reason: "fact_missing" },
          },
        };
        return c.json(missing, 404);
      }
      if (error instanceof AskVoiceMissingError) {
        // The voice hello is not the asker's own recording, or will not last to her morning.
        const missing: ApiErrorBody = {
          error: {
            code: "not_found",
            message: "That voice hello is no longer here.",
            details: { reason: "voice_missing" },
          },
        };
        return c.json(missing, 404);
      }
      if (error instanceof AskPhotoMissingError) {
        // A photo the ask names is gone or not the asker's to ask with (ADR-33): the app offers
        // to choose it again.
        const missing: ApiErrorBody = {
          error: {
            code: "not_found",
            message: "That photo is no longer here.",
            details: { reason: "photo_missing" },
          },
        };
        return c.json(missing, 404);
      }
      if (error instanceof VelaError) {
        if (error.code === "not_found") return c.json(NOT_FOUND, 404);
        if (error.code === "invalid_payload") return c.json(INVALID, 400);
      }
      runtime.logger.error("api_request_failed", { error: errorLabel(error) });
      return error instanceof SessionVerificationUnavailable
        ? c.json(UNAVAILABLE, 503)
        : c.json(INTERNAL, 500);
    }),
  );
  app.use("*", async (c, next) => {
    c.header("cache-control", "no-store");
    if (
      c.req.raw.method === "HEAD" ||
      (c.req.raw.method !== "GET" &&
        (!runtime.writes || !["POST", "PATCH"].includes(c.req.raw.method)))
    ) {
      return c.json(NOT_FOUND, 404);
    }
    await next();
    if (c.res.headers.get("content-disposition") === "inline") {
      c.res.headers.set("cache-control", "private, no-store");
    }
    return c.res;
  });

  // Her phone's routes (ADR-35): no Clerk session, her device token instead, which names her.
  const authenticateDevice: MiddlewareHandler<RuntimeEnv> = async (c, next) => {
    const presented = DEVICE_AUTHORIZATION.exec(c.req.header("Authorization") ?? "");
    const member =
      presented === null
        ? null
        : await runtime.services.memberOfDeviceToken(c.get("db"), presented[1] ?? "");
    if (member === null) return c.json(UNAUTHENTICATED, 401);
    c.set("deviceMember", member);
    await next();
    return c.res;
  };
  app.get("/v1/device", withDatabase, authenticateDevice, (c) => {
    const her = c.get("deviceMember");
    return c.json(
      ApiDeviceMember.parse({
        member_id: her.id,
        display_name: her.displayName,
        address_form: her.addressForm ?? her.displayName,
        language: her.language,
        status: her.status,
        arrival_time: her.arrivalTime,
      }),
    );
  });

  // What Vela sent her phone, newest first; her taps and words go to the pilot Worker's
  // /device/messages, beside the Telegram webhook, where the inbound router runs (ADR-35).
  app.get("/v1/device/messages", withDatabase, authenticateDevice, async (c) => {
    const messages = await runtime.services.loadDeviceMessages(c.get("db"), c.get("deviceMember"));
    return c.json(ApiDeviceMessages.parse({ messages }));
  });
  // A photo or voice note of her message, by her device token (ADR-35).
  app.get("/v1/device/media/:mediaId", withDatabase, authenticateDevice, async (c) => {
    const store = runtime.media?.store;
    if (store === undefined || !MEDIA_ID.test(c.req.param("mediaId"))) {
      return c.json(NOT_FOUND, 404);
    }
    const photo = await runtime.services.readDeviceMedia(
      c.get("db"),
      c.get("deviceMember"),
      c.req.param("mediaId"),
      store,
    );
    if (photo === null) return c.json(NOT_FOUND, 404);
    return c.body(photo.body, 200, {
      "content-type": photo.mime,
      "x-content-type-options": "nosniff",
      "content-disposition": "inline",
    });
  });

  app.get("/v1/me", authenticate, withDatabase, async (c) => {
    const me = await runtime.services.loadApiMe(
      c.get("db"),
      c.get("session"),
      runtime.notificationControls === true,
    );
    return me === null
      ? c.json(NOT_FOUND, 404)
      : c.json(
          ApiMe.parse({ ...me, photos: runtime.media !== undefined, push: runtime.push === true }),
        );
  });
  app.get(
    "/v1/families/:familyId/plan",
    authenticate,
    withDatabase,
    (c, next) =>
      createFamilyAuthorization<RuntimeEnv>((identity, familyId, requiredRole) =>
        runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
      )(c, next),
    async (c) => {
      const plan = await runtime.services.loadApiFamilyPlan(
        c.get("db"),
        c.get("session"),
        c.req.param("familyId"),
      );
      return plan === null ? c.json(FAMILY_NOT_FOUND, 404) : c.json(ApiFamilyPlan.parse(plan));
    },
  );
  app.get(
    "/v1/families/:familyId/members/:memberId/morning",
    authenticate,
    withDatabase,
    async (c) => {
      const preferences = await runtime.services.loadApiMorningPreferences(
        c.get("db"),
        c.get("session"),
        c.req.param("familyId"),
        c.req.param("memberId"),
        runtime.now(),
        { sendAsMe: runtime.sendAsMe === true },
      );
      return preferences === null
        ? c.json(FAMILY_NOT_FOUND, 404)
        : c.json(ApiMorningPreferences.parse(preferences));
    },
  );
  app.get(
    "/v1/families/:familyId/lights",
    authenticate,
    withDatabase,
    (c, next) =>
      createFamilyAuthorization<RuntimeEnv>((identity, familyId, requiredRole) =>
        runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
      )(c, next),
    async (c) => {
      const lights = await runtime.services.loadApiLights(
        c.get("db"),
        c.get("session"),
        c.req.param("familyId"),
        runtime.now(),
      );
      return lights === null
        ? c.json(FAMILY_NOT_FOUND, 404)
        : c.json(lights.map((light) => MemberLight.parse(light)));
    },
  );
  app.get(
    "/v1/families/:familyId/today",
    authenticate,
    withDatabase,
    (c, next) =>
      createFamilyAuthorization<RuntimeEnv>((identity, familyId, requiredRole) =>
        runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
      )(c, next),
    async (c) => {
      const day = await runtime.services.loadApiToday(
        c.get("db"),
        c.get("session"),
        c.req.param("familyId"),
        runtime.now(),
      );
      return day === null ? c.json(FAMILY_NOT_FOUND, 404) : c.json(ApiToday.parse(day));
    },
  );
  app.get(
    "/v1/families/:familyId",
    authenticate,
    withDatabase,
    (c, next) =>
      createFamilyAuthorization<RuntimeEnv>((identity, familyId, requiredRole) =>
        runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
      )(c, next),
    async (c) => {
      const family = await runtime.services.loadApiFamily(
        c.get("db"),
        c.get("session"),
        c.req.param("familyId"),
        runtime.push === true,
      );
      return family === null ? c.json(FAMILY_NOT_FOUND, 404) : c.json(ApiFamily.parse(family));
    },
  );
  app.get(
    "/v1/families/:familyId/exchanges",
    authenticate,
    withDatabase,
    (c, next) =>
      createFamilyAuthorization<RuntimeEnv>((identity, familyId, requiredRole) =>
        runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
      )(c, next),
    async (c) => {
      const limit = Number(c.req.query("limit"));
      const page = await runtime.services.loadApiExchanges(
        c.get("db"),
        c.get("session"),
        c.req.param("familyId"),
        runtime.now(),
        {
          cursor: c.req.query("cursor"),
          ...(Number.isInteger(limit) && limit > 0 ? { limit } : {}),
        },
      );
      return page === null ? c.json(FAMILY_NOT_FOUND, 404) : c.json(ApiExchangePage.parse(page));
    },
  );
  app.get("/v1/families/:familyId/questions", authenticate, withDatabase, async (c) => {
    const planned = await runtime.services.loadApiPlannedQuestions(
      c.get("db"),
      c.get("session"),
      c.req.param("familyId"),
    );
    return planned === null
      ? c.json(FAMILY_NOT_FOUND, 404)
      : c.json(ApiPlannedQuestions.parse(planned));
  });
  // The family book (ADR-39): every live member reads it; reading never needs Vela Light.
  app.get(
    "/v1/families/:familyId/book",
    authenticate,
    withDatabase,
    (c, next) =>
      createFamilyAuthorization<RuntimeEnv>((identity, familyId, requiredRole) =>
        runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
      )(c, next),
    async (c) => {
      const book = await runtime.services.loadApiBook(
        c.get("db"),
        c.get("session"),
        c.req.param("familyId"),
        runtime.now(),
      );
      return book === null ? c.json(FAMILY_NOT_FOUND, 404) : c.json(ApiBook.parse(book));
    },
  );
  // Care (ADR-63): her state for being noticed, the needs waiting for her family, and who took care
  // of what. Any live member of the family; never her own needs. 404 where Care is off.
  app.get(
    "/v1/families/:familyId/care",
    authenticate,
    async (c, next) => {
      if (runtime.capabilities?.care !== true) return c.json(NOT_FOUND, 404);
      await next();
      return c.res;
    },
    withDatabase,
    (c, next) =>
      createFamilyAuthorization<RuntimeEnv>((identity, familyId, requiredRole) =>
        runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
      )(c, next),
    async (c) => {
      const found = await runtime.services.loadApiCare(
        { db: c.get("db"), config: { care: runtime.capabilities?.care === true } },
        c.get("session"),
        c.req.param("familyId"),
        runtime.now(),
      );
      return found === null ? c.json(FAMILY_NOT_FOUND, 404) : c.json(ApiCare.parse(found));
    },
  );
  // Reminders to ask her how something went (spec §12): the caller's own, and the family's coming
  // dated facts they could be reminded of. Any live member of the family.
  app.get(
    "/v1/families/:familyId/reminders",
    authenticate,
    withDatabase,
    (c, next) =>
      createFamilyAuthorization<RuntimeEnv>((identity, familyId, requiredRole) =>
        runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
      )(c, next),
    async (c) => {
      const found = await runtime.services.loadApiReminders(
        c.get("db"),
        c.get("session"),
        c.req.param("familyId"),
        runtime.now(),
      );
      return found === null ? c.json(FAMILY_NOT_FOUND, 404) : c.json(ApiReminders.parse(found));
    },
  );
  // The family's photo box (ADR-58): every live member reads it, where the box is on.
  app.get(
    "/v1/families/:familyId/photo-box",
    authenticate,
    async (c, next) => {
      if (runtime.capabilities?.photo_box !== true) return c.json(NOT_FOUND, 404);
      await next();
      return c.res;
    },
    withDatabase,
    (c, next) =>
      createFamilyAuthorization<RuntimeEnv>((identity, familyId, requiredRole) =>
        runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
      )(c, next),
    async (c) => {
      const box = await runtime.services.loadApiPhotoBox(
        c.get("db"),
        c.get("session"),
        c.req.param("familyId"),
      );
      return box === null ? c.json(FAMILY_NOT_FOUND, 404) : c.json(ApiPhotoBox.parse(box));
    },
  );
  // One exchange, for a link or a tapped notice: the service reads its family and answers null for
  // anything the caller may not see, which is 404 without saying whether it exists.
  app.get("/v1/exchanges/:exchangeId", authenticate, withDatabase, async (c) => {
    const exchange = await runtime.services.loadApiExchange(
      c.get("db"),
      c.get("session"),
      c.req.param("exchangeId"),
      runtime.now(),
    );
    return exchange === null ? c.json(NOT_FOUND, 404) : c.json(ApiExchangeSummary.parse(exchange));
  });
  const support = runtime.weeklySupport;
  const supportBase = "/v1/families/:familyId/weekly-support/:memberId";
  const supportDeps = (db: VelaDatabase) => ({
    db,
    clock: { now: runtime.now },
    config: support?.config ?? { enabled: false, noticeVersion: "", familyIds: [] },
  });
  if (support) {
    app.get(supportBase, authenticate, withDatabase, async (c) =>
      c.json(
        SupportReport.parse(
          await support.services.loadWeeklySupportReport(
            supportDeps(c.get("db")),
            c.get("session"),
            c.req.param("familyId").toLowerCase(),
            c.req.param("memberId").toLowerCase(),
          ),
        ),
      ),
    );
    app.get(`${supportBase}/presentations/:presentationId`, authenticate, withDatabase, async (c) =>
      c.json(
        SupportPresentation.parse(
          await support.services.loadWeeklySupportPresentation(
            supportDeps(c.get("db")),
            c.get("session"),
            c.req.param("familyId").toLowerCase(),
            c.req.param("memberId").toLowerCase(),
            c.req.param("presentationId").toLowerCase(),
          ),
        ),
      ),
    );
  }
  // Organisers only: the read carries her week's counts, which she is never shown (spec §8). A
  // `member` that is not her, or no `member`, is 404.
  app.get(
    "/v1/families/:familyId/weekly-read",
    authenticate,
    withDatabase,
    (c, next) =>
      createFamilyAuthorization<RuntimeEnv>(
        (identity, familyId, requiredRole) =>
          runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
        "organiser",
      )(c, next),
    async (c) => {
      // `read` opens one of her earlier weeks; without it, her latest.
      const readId = c.req.query("read");
      const read = await runtime.services.loadApiWeeklyRead(
        c.get("db"),
        c.get("session"),
        c.req.param("familyId"),
        c.req.query("member"),
        runtime.now(),
        readId === undefined ? {} : { readId },
      );
      return read === null ? c.json(NOT_FOUND, 404) : c.json(ApiWeeklyRead.parse(read));
    },
  );
  // Her earlier weeks: dates and ids of her sent reads, newest first. Organisers only, as above.
  app.get(
    "/v1/families/:familyId/weekly-reads",
    authenticate,
    withDatabase,
    (c, next) =>
      createFamilyAuthorization<RuntimeEnv>(
        (identity, familyId, requiredRole) =>
          runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
        "organiser",
      )(c, next),
    async (c) => {
      const list = await runtime.services.listApiWeeklyReads(
        c.get("db"),
        c.get("session"),
        c.req.param("familyId"),
        c.req.query("member"),
      );
      return list === null ? c.json(NOT_FOUND, 404) : c.json(ApiWeeklyReadList.parse(list));
    },
  );
  // Organisers only: the family's own quiet notices are hers (spec §8). Vela's months are the
  // service's to filter, so that no one family can be read out of them.
  app.get(
    "/v1/families/:familyId/precision",
    authenticate,
    withDatabase,
    (c, next) =>
      createFamilyAuthorization<RuntimeEnv>(
        (identity, familyId, requiredRole) =>
          runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
        "organiser",
      )(c, next),
    async (c) => {
      const precision = await runtime.services.loadApiPrecision(
        c.get("db"),
        c.get("session"),
        c.req.param("familyId"),
        runtime.now(),
      );
      return precision === null ? c.json(NOT_FOUND, 404) : c.json(ApiPrecision.parse(precision));
    },
  );
  // The event names its family, so no family middleware: the service answers organisers only.
  app.get("/v1/quiet/:quietEventId", authenticate, withDatabase, async (c) => {
    const notice = await runtime.services.loadApiQuiet(
      c.get("db"),
      c.get("session"),
      c.req.param("quietEventId"),
    );
    return notice === null ? c.json(NOT_FOUND, 404) : c.json(ApiQuietNotice.parse(notice));
  });
  // A photo or stored voice the family may see (ADR-33, ADR-39), proxied from the store: there is no signed or public URL.
  // Without a store, and for an id that is not a uuid, it is 404 before a connection is opened.
  app.get(
    "/v1/families/:familyId/media/:mediaId",
    authenticate,
    async (c, next) => {
      if (runtime.media === undefined || !MEDIA_ID.test(c.req.param("mediaId"))) {
        return c.json(NOT_FOUND, 404);
      }
      await next();
      return c.res;
    },
    withDatabase,
    (c, next) =>
      createFamilyAuthorization<RuntimeEnv>((identity, familyId, requiredRole) =>
        runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
      )(c, next),
    async (c) => {
      const media = runtime.media;
      if (media === undefined) return c.json(NOT_FOUND, 404);
      const role = c.req.query("role") ?? "original";
      if (role !== "original") return c.json(NOT_FOUND, 404);
      const photo = await runtime.services.readApiMedia(
        c.get("db"),
        c.get("session"),
        c.req.param("familyId"),
        c.req.param("mediaId"),
        media.store,
        "original",
      );
      if (photo === null) return c.json(NOT_FOUND, 404);
      c.header("cache-control", "private, no-store");
      return c.body(photo.body, 200, {
        "cache-control": "private, no-store",
        "content-type": photo.mime,
        "x-content-type-options": "nosniff",
        "content-disposition": "inline",
      });
    },
  );
  if (runtime.parentConnection !== undefined) {
    app.get(
      "/v1/families/:familyId/members/:memberId/connection",
      authenticate,
      withDatabase,
      async (c) => {
        const status = await runtime.parentConnection?.(
          { db: c.get("db") },
          c.get("session"),
          c.req.param("familyId"),
          c.req.param("memberId"),
        );
        return c.json(ApiParentConnection.parse(status), 200);
      },
    );
  }
  const writes = runtime.writes;
  const questionProfiles = runtime.questionProfiles;
  if (questionProfiles !== undefined) {
    app.get(
      "/v1/families/:familyId/members/:memberId/question-profile",
      authenticate,
      withDatabase,
      async (c) => {
        const result = await questionProfiles.load(
          {
            db: c.get("db"),
            clock: { now: () => runtime.now() },
            savingEnabled: questionProfiles.saving && runtime.writes !== undefined,
          },
          c.get("session"),
          c.req.param("familyId"),
          c.req.param("memberId"),
        );
        c.header("Cache-Control", "no-store");
        return c.json(ApiQuestionProfile.parse(result), 200);
      },
    );
  }
  const sharing = runtime.memorySharing;
  const sharingIds: MiddlewareHandler<RuntimeEnv> = async (c, next) => {
    if (Object.values(c.req.param()).some((id) => typeof id !== "string" || !MEDIA_ID.test(id)))
      return c.json(INVALID, 400);
    await next();
    return c.res;
  };
  if (sharing) {
    const readDeps = (db: VelaDatabase) => ({
      db,
      clock: { now: () => runtime.now() },
      config: sharing.config,
    });
    app.get(
      "/v1/families/:familyId/memories/:memoryId/sharing",
      authenticate,
      sharingIds,
      withDatabase,
      async (c) => {
        const view = await sharing.services.loadMemorySharingView(
          readDeps(c.get("db")),
          c.get("session"),
          c.req.param("familyId").toLowerCase(),
          c.req.param("memoryId").toLowerCase(),
        );
        return view === null ? c.json(NOT_FOUND, 404) : c.json(MemorySharingView.parse(view), 200);
      },
    );
    app.get(
      "/v1/families/:familyId/memory-sharing-presentations/:presentationId",
      authenticate,
      sharingIds,
      withDatabase,
      async (c) => {
        const preview = await sharing.services.loadMemorySharingPresentation(
          readDeps(c.get("db")),
          c.get("session"),
          c.req.param("familyId").toLowerCase(),
          c.req.param("presentationId").toLowerCase(),
        );
        return preview === null
          ? c.json(NOT_FOUND, 404)
          : c.json(MemorySharePreview.parse(preview), 200);
      },
    );
    app.get(
      "/v1/families/:familyId/shared-memories",
      authenticate,
      sharingIds,
      withDatabase,
      async (c) => {
        const cursors = c.req.queries("cursor") ?? [];
        if (cursors.length > 1 || (cursors.length === 1 && !MEDIA_ID.test(cursors[0] ?? "")))
          return c.json(INVALID, 400);
        const page = await sharing.services.loadSharedKeptMemories(
          readDeps(c.get("db")),
          c.get("session"),
          c.req.param("familyId").toLowerCase(),
          cursors[0]?.toLowerCase() ?? null,
        );
        return page === null
          ? c.json(NOT_FOUND, 404)
          : c.json(SharedKeptMemoryPage.parse(page), 200);
      },
    );
  }
  const memories = runtime.memories;
  if (memories) {
    const memoryReadDeps = (db: VelaDatabase) => ({
      db,
      clock: { now: () => runtime.now() },
      config: memories.config,
    });
    const cursorOf = (c: Context<RuntimeEnv>): string | null | undefined => {
      const cursors = c.req.queries("cursor") ?? [];
      if (cursors.length > 1 || (cursors.length === 1 && !MEDIA_ID.test(cursors[0] ?? "")))
        return undefined;
      return cursors[0]?.toLowerCase() ?? null;
    };
    app.get(
      "/v1/families/:familyId/memory-permission",
      authenticate,
      sharingIds,
      withDatabase,
      async (c) => {
        const state = await memories.services.loadMemoryPermission(
          memoryReadDeps(c.get("db")),
          c.get("session"),
          c.req.param("familyId").toLowerCase(),
        );
        return state === null
          ? c.json(NOT_FOUND, 404)
          : c.json(MemoryPermissionState.parse(state), 200);
      },
    );
    app.get(
      "/v1/families/:familyId/memory-permission-presentations/:presentationId",
      authenticate,
      sharingIds,
      withDatabase,
      async (c) => {
        const preview = await memories.services.loadMemoryPermissionPresentation(
          memoryReadDeps(c.get("db")),
          c.get("session"),
          c.req.param("familyId").toLowerCase(),
          c.req.param("presentationId").toLowerCase(),
        );
        return preview === null
          ? c.json(NOT_FOUND, 404)
          : c.json(MemoryPermissionPreview.parse(preview), 200);
      },
    );
    app.get(
      "/v1/families/:familyId/memory-suggestions",
      authenticate,
      sharingIds,
      withDatabase,
      async (c) => {
        const cursor = cursorOf(c);
        if (cursor === undefined) return c.json(INVALID, 400);
        const page = await memories.services.loadMemoryCandidates(
          memoryReadDeps(c.get("db")),
          c.get("session"),
          c.req.param("familyId").toLowerCase(),
          cursor,
        );
        return page === null
          ? c.json(NOT_FOUND, 404)
          : c.json(MemoryCandidatePage.parse(page), 200);
      },
    );
    app.get(
      "/v1/families/:familyId/memories",
      authenticate,
      sharingIds,
      withDatabase,
      async (c) => {
        const cursor = cursorOf(c);
        if (cursor === undefined) return c.json(INVALID, 400);
        const page = await memories.services.loadKeptMemories(
          memoryReadDeps(c.get("db")),
          c.get("session"),
          c.req.param("familyId").toLowerCase(),
          cursor,
        );
        return page === null ? c.json(NOT_FOUND, 404) : c.json(KeptMemoryPage.parse(page), 200);
      },
    );
    // The sharing group serves the same read once it is configured; until then the memories group
    // does, so what a parent shared from her chat reaches the people she named.
    if (sharing === undefined) {
      app.get(
        "/v1/families/:familyId/shared-memories",
        authenticate,
        sharingIds,
        withDatabase,
        async (c) => {
          const cursor = cursorOf(c);
          if (cursor === undefined) return c.json(INVALID, 400);
          const page = await memories.services.loadSharedKeptMemories(
            memoryReadDeps(c.get("db")),
            c.get("session"),
            c.req.param("familyId").toLowerCase(),
            cursor,
          );
          return page === null
            ? c.json(NOT_FOUND, 404)
            : c.json(SharedKeptMemoryPage.parse(page), 200);
        },
      );
    }
  }
  if (writes) {
    const checkActivity: MiddlewareHandler<RuntimeEnv> = async (c, next) => {
      if ((await writes.verifyActiveSession(c.get("session"))) !== true) {
        return c.json(UNAUTHENTICATED, 401);
      }
      await next();
      return c.res;
    };
    if (support) {
      const actions = [
        [
          "presentations",
          SupportNoInput,
          SupportPrepared,
          support.services.prepareWeeklySupportPermission,
        ],
        [
          "permission",
          SupportPermissionChoice,
          SupportWriteResult,
          support.services.answerWeeklySupportPermission,
        ],
        ["stop", SupportNoInput, SupportWriteResult, support.services.stopWeeklySupport],
        ["review", SupportReviewChoice, SupportWriteResult, support.services.reviewWeeklySupport],
        [
          "remove",
          SupportRemoveChoice,
          SupportWriteResult,
          support.services.removeWeeklySupportReview,
        ],
      ] as const;
      for (const [action, input, output, run] of actions) {
        app.post(
          `${supportBase}/${action}`,
          authenticate,
          validateWrite(input, runtime.logger),
          checkActivity,
          withDatabase,
          async (c) => {
            const result = await run(
              supportDeps(c.get("db")),
              c.get("session"),
              c.get("writeKey"),
              c.req.param("familyId").toLowerCase(),
              c.req.param("memberId").toLowerCase(),
              c.get("writeInput"),
            );
            if (result.response.status !== 200) throw new Error("Invalid support response");
            c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
            return c.json(output.parse(result.response.body));
          },
        );
      }
    }
    if (sharing) {
      const newSharingEnabled: MiddlewareHandler<RuntimeEnv> = async (c, next) => {
        if (sharing.config.richMemories !== true) return c.json(NOT_FOUND, 404);
        await next();
        return c.res;
      };
      const sharingDeps = (db: VelaDatabase) => ({
        db,
        clock: writes.clock,
        config: sharing.config,
      });
      // Map stale confirmations before the generic handler; never expose a domain message.
      const sharingWrite = async <T>(run: () => Promise<T>): Promise<T> => {
        try {
          return await run();
        } catch (error) {
          if (error instanceof VelaError && error.code === "illegal_state")
            throw new ApiIdempotencyError("conflict");
          throw error;
        }
      };
      app.post(
        "/v1/families/:familyId/memories/:memoryId/sharing/presentations",
        newSharingEnabled,
        authenticate,
        sharingIds,
        validateWrite(MemoryShareRecipients, runtime.logger),
        checkActivity,
        withDatabase,
        async (c) => {
          const selected = MemoryShareRecipients.parse(c.get("writeInput"));
          const result = await sharingWrite(() =>
            sharing.services.createMemorySharingPresentation(
              sharingDeps(c.get("db")),
              c.get("session"),
              c.get("writeKey"),
              c.req.param("familyId").toLowerCase(),
              {
                memory_id: c.req.param("memoryId").toLowerCase(),
                recipient_ids: selected.recipient_ids,
              },
            ),
          );
          if (result.response.status !== 200 || typeof result.replayed !== "boolean")
            throw new Error("Invalid sharing response");
          c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
          return c.json(MemorySharePrepared.parse(result.response.body), 200);
        },
      );
      app.post(
        "/v1/families/:familyId/memory-sharing/confirm",
        newSharingEnabled,
        authenticate,
        sharingIds,
        validateWrite(MemoryShareChoice, runtime.logger),
        checkActivity,
        withDatabase,
        async (c) => {
          const choice = MemoryShareChoice.parse(c.get("writeInput"));
          const result = await sharingWrite(() =>
            sharing.services.confirmMemorySharing(
              sharingDeps(c.get("db")),
              c.get("session"),
              c.get("writeKey"),
              c.req.param("familyId").toLowerCase(),
              { ...choice, presentation_id: choice.presentation_id.toLowerCase() },
            ),
          );
          if (result.response.status !== 200 || typeof result.replayed !== "boolean")
            throw new Error("Invalid sharing response");
          c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
          return c.json(MemoryShareSaved.parse(result.response.body), 200);
        },
      );
      app.post(
        "/v1/families/:familyId/memories/:memoryId/sharing/stop",
        authenticate,
        sharingIds,
        validateWrite(MemoryShareStop, runtime.logger),
        checkActivity,
        withDatabase,
        async (c) => {
          const result = await sharingWrite(() =>
            sharing.services.stopSharingMemory(
              sharingDeps(c.get("db")),
              c.get("session"),
              c.get("writeKey"),
              c.req.param("familyId").toLowerCase(),
              c.req.param("memoryId").toLowerCase(),
            ),
          );
          if (result.response.status !== 200 || typeof result.replayed !== "boolean")
            throw new Error("Invalid sharing response");
          c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
          return c.json(MemoryShareStopped.parse(result.response.body), 200);
        },
      );
    }
    if (memories) {
      const newMemoriesEnabled =
        (gated: boolean): MiddlewareHandler<RuntimeEnv> =>
        async (c, next) => {
          if (gated && memories.config.richMemories !== true) return c.json(NOT_FOUND, 404);
          await next();
          return c.res;
        };
      const memoryDeps = (db: VelaDatabase) => ({
        db,
        clock: writes.clock,
        config: memories.config,
      });
      // Stale choices become 409 without exposing a domain message.
      const memoryWrite = async <T>(run: () => Promise<T>): Promise<T> => {
        try {
          return await run();
        } catch (error) {
          if (error instanceof VelaError && error.code === "illegal_state")
            throw new ApiIdempotencyError("conflict");
          throw error;
        }
      };
      type MemoryWrite = (
        deps: ReturnType<typeof memoryDeps>,
        c: Context<RuntimeEnv>,
      ) => Promise<{ response: { status: number; body: unknown }; replayed?: boolean }>;
      const memoryRoute = (
        path: string,
        input: WriteSchema,
        output: { parse: (value: unknown) => unknown },
        gated: boolean,
        run: MemoryWrite,
      ) =>
        app.post(
          path,
          newMemoriesEnabled(gated),
          authenticate,
          sharingIds,
          validateWrite(input, runtime.logger),
          checkActivity,
          withDatabase,
          async (c) => {
            const result = await memoryWrite(() => run(memoryDeps(c.get("db")), c));
            if (result.response.status !== 200 || typeof result.replayed !== "boolean")
              throw new Error("Invalid memory response");
            c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
            return c.json(output.parse(result.response.body), 200);
          },
        );
      const family = (c: Context<RuntimeEnv>) => c.req.param("familyId")?.toLowerCase() ?? "";
      memoryRoute(
        "/v1/families/:familyId/memory-permission/presentations",
        MemoryPermissionPrepare,
        MemoryPermissionPrepared,
        true,
        (deps, c) =>
          memories.services.prepareMemoryPermission(
            deps,
            c.get("session"),
            c.get("writeKey"),
            family(c),
            c.get("writeInput"),
          ),
      );
      memoryRoute(
        "/v1/families/:familyId/memory-permission/answer",
        MemoryPermissionChoice,
        MemoryPermissionAnswered,
        true,
        (deps, c) => {
          const choice = MemoryPermissionChoice.parse(c.get("writeInput"));
          return memories.services.answerMemoryPermission(
            deps,
            c.get("session"),
            c.get("writeKey"),
            family(c),
            { ...choice, presentation_id: choice.presentation_id.toLowerCase() },
          );
        },
      );
      // Turning off and clearing never depends on the switch or a subscription.
      memoryRoute(
        "/v1/families/:familyId/memory-permission/withdraw",
        MemoryNoInput,
        MemoryWithdrawn,
        false,
        (deps, c) =>
          memories.services.withdrawOwnMemoryConsent(
            deps,
            c.get("session"),
            c.get("writeKey"),
            family(c),
          ),
      );
      memoryRoute(
        "/v1/families/:familyId/memory-suggestions/:candidateId/dismiss",
        MemoryNoInput,
        MemoryDismissed,
        false,
        (deps, c) =>
          memories.services.dismissMemoryCandidate(
            deps,
            c.get("session"),
            c.get("writeKey"),
            family(c),
            c.req.param("candidateId")?.toLowerCase() ?? "",
          ),
      );
      memoryRoute(
        "/v1/families/:familyId/memories/keep",
        MemoryKeepChoice,
        MemoryKept,
        true,
        (deps, c) => {
          const choice = MemoryKeepChoice.parse(c.get("writeInput"));
          return memories.services.keepMemoryCandidate(
            deps,
            c.get("session"),
            c.get("writeKey"),
            family(c),
            { ...choice, candidate_id: choice.candidate_id.toLowerCase() },
          );
        },
      );
      memoryRoute(
        "/v1/families/:familyId/memories/:memoryId/remove",
        MemoryNoInput,
        MemoryRemoved,
        false,
        (deps, c) =>
          memories.services.removeKeptMemory(
            deps,
            c.get("session"),
            c.get("writeKey"),
            family(c),
            c.req.param("memoryId")?.toLowerCase() ?? "",
          ),
      );
    }
    const routes = [
      ["POST", "/v1/me/provision", ApiAccountProfile, writes.services.provisionApiAccount],
      ["PATCH", "/v1/me", ApiAccountPatch, writes.services.updateApiAccount],
    ] as const;
    for (const [method, path, schema, service] of routes) {
      app.on(
        method,
        path,
        authenticate,
        validateWrite(schema, runtime.logger),
        checkActivity,
        withDatabase,
        async (c) => {
          const input = c.get("writeInput");
          if (
            runtime.admission !== undefined &&
            typeof input === "object" &&
            input !== null &&
            "language" in input &&
            typeof input.language === "string" &&
            !pilotSpeaks(runtime.admission.config, input.language)
          )
            return c.json(
              {
                error: {
                  code: "invalid",
                  message: "This trial uses English.",
                  details: { reason: "pilot_english_only" },
                },
              },
              400,
            );
          const accountDeps = {
            db: c.get("db"),
            clock: writes.clock,
            ...(runtime.notificationControls === true ? { notificationControls: true } : {}),
          };
          const result = await service(
            accountDeps,
            c.get("session"),
            c.get("writeKey"),
            c.get("writeInput"),
          );
          if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
            throw new Error("Invalid API mutation response");
          }
          const user = ApiUser.parse(result.response.body);
          c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
          return c.json(user, 200);
        },
      );
    }
    const accounts = writes.accounts;
    if (accounts !== undefined) {
      // Clerk first: once its user is gone no session of it can write again, and Clerk's signed
      // user.deleted runs the same deletion here should this request end before it does. Clerk
      // unreachable is a 503 with nothing changed, so the app can simply try again.
      app.post(
        "/v1/me/delete",
        authenticate,
        validateWrite(DeleteAccount, runtime.logger),
        checkActivity,
        withDatabase,
        async (c) => {
          const identity = c.get("session");
          await accounts.deleteClerkUser(identity.authSubject);
          const { released, after } = await accounts.deleteAccount(
            {
              db: c.get("db"),
              clock: writes.clock,
              ...(writes.alerts === undefined ? {} : { alerts: writes.alerts }),
            },
            identity.authSubject,
          );
          await runAfterCommit(writes.nudges, after, writes.clock.now(), (event, fields) =>
            runtime.logger.error(event, fields),
          );
          return c.json(
            ApiAccountDeleted.parse({
              deleted: true,
              left: released.filter((one) => one.outcome === "left").length,
              kept: released.filter((one) => one.outcome === "kept").length,
            }),
            200,
          );
        },
      );
    }
    const links = writes.links;
    if (links !== undefined) {
      app.post(
        "/v1/me/link",
        authenticate,
        validateWrite(ApiLinkStartInput, runtime.logger),
        checkActivity,
        withDatabase,
        async (c) => {
          if (!/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(links.telegramBotUsername))
            return c.json(UNAVAILABLE, 503);
          const modern = ApiLinkStartInput.parse(c.get("writeInput")).confirmation === "telegram";
          if (modern && links.requesterLabel === undefined) return c.json(UNAVAILABLE, 503);
          const label = modern ? await links.requesterLabel?.(c.get("session")) : undefined;
          if (modern && (typeof label !== "string" || label.length === 0))
            throw new SessionVerificationUnavailable();
          const args = [
            { db: c.get("db"), clock: writes.clock },
            c.get("session"),
            c.get("writeKey"),
          ] as const;
          const result =
            label === undefined
              ? await links.start(...args)
              : await links.start(...args, { requesterLabel: label });
          if (result.response.status !== 201 || typeof result.replayed !== "boolean")
            throw new Error("Invalid account link response");
          const challenge = ApiLinkChallenge.parse(result.response.body);
          const telegramUrl = new URL(`https://t.me/${links.telegramBotUsername}`);
          telegramUrl.searchParams.set("start", `link_${challenge.challenge_id}`);
          c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
          return c.json(
            ApiLinkChallenge.parse({
              ...challenge,
              telegram_url: telegramUrl.toString(),
              ...(links.lineBasicId == null
                ? {}
                : {
                    line_url: lineInviteLink(links.lineBasicId, `link_${challenge.challenge_id}`),
                  }),
            }),
            201,
          );
        },
      );
      if (links.status !== undefined) {
        app.get("/v1/me/link/:challengeId", authenticate, withDatabase, async (c) => {
          const id = c.req.param("challengeId");
          if (!ApiLinkRequestInput.shape.challenge_id.safeParse(id).success)
            return c.json(NOT_FOUND, 404);
          const status = await links.status?.(
            {
              db: c.get("db"),
              clock: writes.clock,
              pilotAdmission: c.get("pilotAdmission") ?? runtime.admission?.config,
            },
            c.get("session"),
            id,
          );
          return c.json(ApiLinkStatus.parse(status), 200);
        });
      }
      for (const operation of ["confirm", "cancel"] as const) {
        app.post(
          `/v1/me/link/${operation}`,
          authenticate,
          validateWrite(ApiLinkRequestInput, runtime.logger),
          checkActivity,
          withDatabase,
          async (c) => {
            const { challenge_id } = ApiLinkRequestInput.parse(c.get("writeInput"));
            const deps = {
              db: c.get("db"),
              clock: writes.clock,
              pilotAdmission: c.get("pilotAdmission") ?? runtime.admission?.config,
            };
            if (operation === "cancel" && links.cancel === undefined) return c.json(NOT_FOUND, 404);
            const result =
              operation === "confirm"
                ? await links.complete(
                    deps,
                    c.get("session"),
                    c.get("writeKey"),
                    challenge_id,
                    undefined,
                  )
                : await links.cancel?.(deps, c.get("session"), c.get("writeKey"), challenge_id);
            if (result === undefined) return c.json(NOT_FOUND, 404);
            c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
            if (operation === "confirm")
              return c.json(ApiLinkOutcome.parse(result.response.body), 200);
            if (
              typeof result.response.body !== "object" ||
              result.response.body === null ||
              !("cancelled" in result.response.body) ||
              result.response.body.cancelled !== true
            )
              throw new Error("Invalid link cancellation response");
            return c.json({ cancelled: true }, 200);
          },
        );
      }
      app.post(
        "/v1/me/link/complete",
        authenticate,
        validateWrite(ApiLinkCompleteInput, runtime.logger),
        checkActivity,
        withDatabase,
        async (c) => {
          const input = ApiLinkCompleteInput.parse(c.get("writeInput"));
          const result = await links.complete(
            {
              db: c.get("db"),
              clock: writes.clock,
              ...(runtime.admission === undefined
                ? {}
                : { pilotAdmission: c.get("pilotAdmission") ?? runtime.admission.config }),
            },
            c.get("session"),
            c.get("writeKey"),
            input.challenge_id,
            input.code,
          );
          if (result.response.status !== 200 || typeof result.replayed !== "boolean")
            throw new Error("Invalid account link response");
          c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
          return c.json(ApiLinkOutcome.parse(result.response.body), 200);
        },
      );
    }
    if (questionProfiles !== undefined) {
      for (const operation of ["save", "forget"] as const) {
        app.post(
          `/v1/families/:familyId/members/:memberId/question-profile/${operation}`,
          authenticate,
          validateWrite(
            operation === "save" ? SaveQuestionProfile : ForgetQuestionProfile,
            runtime.logger,
          ),
          checkActivity,
          withDatabase,
          async (c) => {
            const result = await questionProfiles[operation](
              {
                db: c.get("db"),
                clock: writes.clock,
                savingEnabled: questionProfiles.saving,
                config: {
                  ...questionProfiles.config,
                  ...(runtime.admission === undefined
                    ? {}
                    : { pilotAdmission: c.get("pilotAdmission") ?? runtime.admission.config }),
                },
              },
              c.get("session"),
              c.get("writeKey"),
              c.req.param("familyId"),
              c.req.param("memberId"),
              c.get("writeInput"),
            );
            c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
            return c.json(
              operation === "save"
                ? ApiQuestionProfileSaved.parse(result.response.body)
                : ApiQuestionProfileForgotten.parse(result.response.body),
              200,
            );
          },
        );
      }
    }
    if (runtime.personalQuestions !== undefined) {
      const personal = runtime.personalQuestions;
      app.post(
        "/v1/families/:familyId/personal-question-drafts",
        authenticate,
        validateWrite(DraftPersonalQuestion, runtime.logger),
        checkActivity,
        withDatabase,
        async (c) => {
          const result = await personal.draft(
            {
              db: c.get("db"),
              clock: writes.clock,
              ai: personal.ai,
              config: {
                ...personal.config,
                ...(runtime.admission === undefined
                  ? {}
                  : {
                      pilotAdmission: c.get("pilotAdmission") ?? runtime.admission.config,
                    }),
              },
            },
            c.get("session"),
            c.req.param("familyId"),
            c.get("writeInput"),
          );
          c.header("Cache-Control", "no-store");
          return c.json(ApiPersonalQuestionDraft.parse(result), 200);
        },
      );
    }
    app.post(
      "/v1/families/:familyId/exchanges",
      authenticate,
      validateWrite(ComposeAsk, runtime.logger),
      checkActivity,
      withDatabase,
      (c, next) =>
        createFamilyAuthorization<RuntimeEnv>((identity, familyId, requiredRole) =>
          runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
        )(c, next),
      async (c) => {
        const result = await writes.services.composeApiAsk(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("familyId"),
          c.get("writeInput"),
        );
        if (result.response.status !== 201 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        const ask = ApiComposedAsk.parse(result.response.body);
        // Only committed outbound IDs are handed off; reconcile still retries queued work.
        await handOffCommittedMessage(
          c,
          runAfterCommit(writes.nudges, result.after, writes.clock.now(), (event, fields) =>
            runtime.logger.error(event, fields),
          ),
        );
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(ask, 201);
      },
    );
    const familyDeps = writes.families;
    if (familyDeps !== undefined) {
      app.post(
        "/v1/families/:familyId/members/:memberId/parent-link",
        authenticate,
        validateWrite(ParentLinkRequest, runtime.logger),
        checkActivity,
        withDatabase,
        async (c) => {
          const result = await writes.services.shareApiParentLink(
            { db: c.get("db"), clock: writes.clock, ...familyDeps },
            c.get("session"),
            c.get("writeKey"),
            c.req.param("familyId"),
            c.req.param("memberId"),
            c.get("writeInput"),
          );
          if (result.response.status !== 200 || typeof result.replayed !== "boolean")
            throw new Error("Invalid parent link response");
          c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
          return c.json(ApiParentLink.parse(result.response.body), 200);
        },
      );
      // No family exists yet, so there is no family middleware: the caller becomes its organiser.
      app.post(
        "/v1/families",
        authenticate,
        validateWrite(CreateFamily, runtime.logger),
        checkActivity,
        withDatabase,
        async (c) => {
          const admission = runtime.admission;
          if (admission !== undefined && admission.appSetup !== true)
            return c.json(
              {
                error: {
                  code: "forbidden",
                  message: "Start your trial family in Telegram, then link it here.",
                  details: { reason: "pilot_telegram_first" },
                },
              },
              403,
            );
          if (
            admission !== undefined &&
            !pilotSpeaks(
              admission.config,
              (c.get("writeInput") as CreateFamily).kept_light_member.language,
            )
          )
            return c.json(
              {
                error: {
                  code: "forbidden",
                  message: "The closed test does not run in this language yet.",
                  details: { reason: "pilot_language" },
                },
              },
              403,
            );
          const result = await writes.services.createApiFamily(
            { db: c.get("db"), clock: writes.clock, ...familyDeps },
            c.get("session"),
            c.get("writeKey"),
            c.get("writeInput"),
          );
          if (result.response.status !== 201 || typeof result.replayed !== "boolean") {
            throw new Error("Invalid API mutation response");
          }
          const created = ApiCreatedFamily.parse(result.response.body);
          c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
          return c.json(created, 201);
        },
      );
    }
    app.post(
      "/v1/families/:familyId/plan/trial",
      authenticate,
      validateWrite(StartTrial, runtime.logger),
      checkActivity,
      withDatabase,
      (c, next) =>
        createFamilyAuthorization<RuntimeEnv>((identity, familyId, requiredRole) =>
          runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
        )(c, next),
      async (c) => {
        if (runtime.admission !== undefined) return c.json(NOT_FOUND, 404);
        const result = await writes.services.startApiTrial(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("familyId"),
          c.get("writeInput"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        const trial = ApiTrial.parse(result.response.body);
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(trial, 200);
      },
    );
    // Her phone for the parent surface (ADR-35), set up by an organiser signed in on it. The answer
    // is a credential, so it is never kept in a receipt and never replayed: a retry sets up anew.
    const devices = writes.devices;
    if (devices) {
      app.post(
        "/v1/families/:familyId/members/:memberId/device",
        authenticate,
        validateWrite(DeviceWrite, runtime.logger),
        checkActivity,
        withDatabase,
        (c, next) =>
          createFamilyAuthorization<RuntimeEnv>(
            (identity, familyId, requiredRole) =>
              runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
            "organiser",
          )(c, next),
        async (c) => {
          if (runtime.admission !== undefined) return c.json(NOT_FOUND, 404);
          const set = await writes.services.setUpApiDevice(
            {
              db: c.get("db"),
              clock: writes.clock,
              random: devices.random,
              config: devices.config,
            },
            c.get("session"),
            c.req.param("familyId"),
            c.req.param("memberId"),
          );
          // Her consent request, set up before her yes, goes out now; reconcile is the backstop.
          await runAfterCommit(writes.nudges, set.after, writes.clock.now(), (event, fields) =>
            runtime.logger.error(event, fields),
          );
          return c.json(ApiDeviceSetUp.parse(set.body), 201);
        },
      );
      app.post(
        "/v1/families/:familyId/members/:memberId/device/remove",
        authenticate,
        validateWrite(DeviceWrite, runtime.logger),
        checkActivity,
        withDatabase,
        (c, next) =>
          createFamilyAuthorization<RuntimeEnv>(
            (identity, familyId, requiredRole) =>
              runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
            "organiser",
          )(c, next),
        async (c) => {
          const result = await writes.services.removeApiDevice(
            { db: c.get("db"), clock: writes.clock },
            c.get("session"),
            c.get("writeKey"),
            c.req.param("familyId"),
            c.req.param("memberId"),
          );
          if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
            throw new Error("Invalid API mutation response");
          }
          c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
          return c.json(ApiDeviceRemoved.parse(result.response.body), 200);
        },
      );
    }
    // Someone nearby her (spec A3), by name and relation; nobody is contacted (API contract
    // § "People nearby"). Organisers only, which the service decides inside its transaction.
    app.post(
      "/v1/families/:familyId/nearby",
      authenticate,
      validateWrite(AddNearby, runtime.logger),
      checkActivity,
      withDatabase,
      (c, next) =>
        createFamilyAuthorization<RuntimeEnv>((identity, familyId, requiredRole) =>
          runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
        )(c, next),
      async (c) => {
        const result = await writes.services.addApiNearby(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("familyId"),
          c.get("writeInput"),
        );
        const status = result.response.status;
        if ((status !== 200 && status !== 201) || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        const contact = ApiNearbyContact.parse(result.response.body);
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(contact, status);
      },
    );
    app.post(
      "/v1/nearby/:contactId/remove",
      authenticate,
      validateWrite(RemoveNearby, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.removeApiNearby(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("contactId"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        const removed = ApiNearbyRemoved.parse(result.response.body);
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(removed, 200);
      },
    );
    app.post(
      "/v1/families/:familyId/members/:memberId/morning",
      authenticate,
      validateWrite(SetMorningPreferences, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        if (
          runtime.capabilities?.english_only === true &&
          (c.get("writeInput") as { language: string }).language !== "en"
        )
          return c.json(
            { error: { code: "invalid", message: "This pilot supports English mornings." } },
            400,
          );
        const result = await writes.services.setApiMorningPreferences(
          { db: c.get("db"), clock: writes.clock, sendAsMe: runtime.sendAsMe === true },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("familyId"),
          c.req.param("memberId"),
          c.get("writeInput"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean")
          throw new Error("Invalid API mutation response");
        await runAfterCommit(writes.nudges, result.after, writes.clock.now(), (event, fields) =>
          runtime.logger.error(event, fields),
        );
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(ApiMorningPreferences.parse(result.response.body), 200);
      },
    );
    app.post(
      "/v1/families/:familyId/members/:memberId/pause",
      authenticate,
      validateWrite(PauseMember, runtime.logger),
      checkActivity,
      withDatabase,
      (c, next) =>
        createFamilyAuthorization<RuntimeEnv>((identity, familyId, requiredRole) =>
          runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
        )(c, next),
      async (c) => {
        const result = await writes.services.pauseApiMember(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("familyId"),
          c.req.param("memberId"),
          c.get("writeInput"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        const state = ApiMemberPause.parse(result.response.body);
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(state, 200);
      },
    );
    // Away mode (spec §8): any member of her family sets it or ends it; her schedule decides again
    // after the commit.
    app.post(
      "/v1/families/:familyId/members/:memberId/away",
      authenticate,
      validateWrite(SetAway, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.setApiAway(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("familyId"),
          c.req.param("memberId"),
          c.get("writeInput"),
        );
        if (result.response.status !== 201 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        await runAfterCommit(writes.nudges, result.after, writes.clock.now(), (event, fields) =>
          runtime.logger.error(event, fields),
        );
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(ApiAway.parse(result.response.body), 201);
      },
    );
    app.post(
      "/v1/exchanges/:exchangeId/edit",
      authenticate,
      validateWrite(EditAsk, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.editApiAsk(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("exchangeId"),
          c.get("writeInput"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(ApiEditedAsk.parse(result.response.body), 200);
      },
    );
    // The asker takes an ask back before her morning is prepared (spec §19).
    app.post(
      "/v1/exchanges/:exchangeId/withdraw",
      authenticate,
      validateWrite(WithdrawAsk, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.withdrawApiAsk(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("exchangeId"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(ApiWithdrawn.parse(result.response.body), 200);
      },
    );
    // She has died (spec §19): any member of her family says so, and nothing about her is sent again.
    app.post(
      "/v1/families/:familyId/members/:memberId/deceased",
      authenticate,
      validateWrite(MarkDeceased, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.markApiDeceased(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("familyId"),
          c.req.param("memberId"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        await runAfterCommit(writes.nudges, result.after, writes.clock.now(), (event, fields) =>
          runtime.logger.error(event, fields),
        );
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(ApiDeceased.parse(result.response.body), 200);
      },
    );
    app.post(
      "/v1/away/:awayId/end",
      authenticate,
      validateWrite(EndAway, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.endApiAway(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("awayId"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        await runAfterCommit(writes.nudges, result.after, writes.clock.now(), (event, fields) =>
          runtime.logger.error(event, fields),
        );
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(ApiAway.parse(result.response.body), 200);
      },
    );
    // Where the founder is told (ADR-34): Leave, which can take a family's last organiser who can
    // be told, and the phone routes below write the alert and hand it over after the commit.
    const alerts = writes.alerts === undefined ? {} : { alerts: writes.alerts };
    // No family middleware: once the caller has left they are no longer a live member, and the
    // replay of the leave itself must still answer. The service checks the membership is theirs.
    app.post(
      "/v1/families/:familyId/members/:memberId/left",
      authenticate,
      validateWrite(LeaveFamily, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.leaveApiFamily(
          { db: c.get("db"), clock: writes.clock, ...alerts },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("familyId"),
          c.req.param("memberId"),
          c.get("writeInput"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        const left = ApiLeft.parse(result.response.body);
        // Committed: now the founder's alert, when the one who left was the last who could be told.
        await runAfterCommit(writes.nudges, result.after, writes.clock.now(), (event, fields) =>
          runtime.logger.error(event, fields),
        );
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(left, 200);
      },
    );
    for (const action of ["fine", "wait"] as const) {
      app.post(
        `/v1/quiet/:quietEventId/${action}`,
        authenticate,
        validateWrite(QuietAction, runtime.logger),
        checkActivity,
        withDatabase,
        async (c) => {
          const result = await writes.services.resolveApiQuiet(
            { db: c.get("db"), clock: writes.clock },
            c.get("session"),
            c.get("writeKey"),
            c.req.param("quietEventId"),
            action,
            c.get("writeInput"),
          );
          if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
            throw new Error("Invalid API mutation response");
          }
          const state = ApiQuietState.parse(result.response.body);
          // Committed: now the messages to the others who were told, and her scheduler's alarm.
          await runAfterCommit(writes.nudges, result.after, writes.clock.now(), (event, fields) =>
            runtime.logger.error(event, fields),
          );
          c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
          return c.json(state, 200);
        },
      );
    }
    // The organisers' verdict on a settled quiet morning, for the precision page (spec §18).
    app.post(
      "/v1/quiet/:quietEventId/useful",
      authenticate,
      validateWrite(QuietUseful, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.markApiQuietUseful(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("quietEventId"),
          c.get("writeInput"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(ApiQuietState.parse(result.response.body), 200);
      },
    );
    // A visible, unlocked Weekly Read opening; fetching the read above never records an event.
    app.post(
      "/v1/weekly-reads/:weeklyReadId/opened",
      authenticate,
      validateWrite(OpenWeeklyRead, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.openApiWeeklyRead(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("weeklyReadId"),
          c.get("writeInput"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(ApiWeeklyReadOpened.parse(result.response.body), 200);
      },
    );
    // An organiser takes a story out of the family book (ADR-39); the service reads its family.
    app.post(
      "/v1/book/:exchangeId/remove",
      authenticate,
      validateWrite(RemoveBookEntry, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.removeApiBookEntry(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("exchangeId"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(ApiBookRemoved.parse(result.response.body), 200);
      },
    );
    // An organiser keeps one of her answers in the family book (ADR-50). The first keep of hers
    // also leaves the note that tells her, handed to the queue after the commit.
    app.post(
      "/v1/book/:exchangeId/keep",
      authenticate,
      validateWrite(KeepBookEntry, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.keepApiAnswer(
          {
            db: c.get("db"),
            clock: writes.clock,
            config: { book: runtime.capabilities?.book === true },
          },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("exchangeId"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        const kept = ApiBookKept.parse(result.response.body);
        await runAfterCommit(writes.nudges, result.after, writes.clock.now(), (event, fields) =>
          runtime.logger.error(event, fields),
        );
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(kept, 200);
      },
    );
    // "Not this one" on a suggestion to keep (ADR-50).
    app.post(
      "/v1/book/:exchangeId/dismiss",
      authenticate,
      validateWrite(DismissKeepSuggestion, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.dismissApiSuggestion(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("exchangeId"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(ApiKeepSuggestionDismissed.parse(result.response.body), 200);
      },
    );
    // The photo box (ADR-58), where it is on: a photo the caller uploaded goes in, and its object is
    // moved out of the prefix the bucket clears after the commit (retention moves any this misses).
    const photoBoxOn: MiddlewareHandler<RuntimeEnv> = async (c, next) => {
      if (runtime.capabilities?.photo_box !== true) return c.json(NOT_FOUND, 404);
      await next();
      return c.res;
    };
    app.post(
      "/v1/families/:familyId/photo-box",
      authenticate,
      photoBoxOn,
      validateWrite(AddToPhotoBox, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.addToApiPhotoBox(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("familyId"),
          c.get("writeInput"),
        );
        if (result.response.status !== 201 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        const added = ApiPhotoBoxPhoto.parse(result.response.body);
        const media = runtime.media;
        if (media !== undefined) {
          try {
            await writes.services.keepBoxPhotoStored(
              {
                db: c.get("db"),
                clock: writes.clock,
                media: media.store,
                logger: { warn: (event, fields) => runtime.logger.error(event, fields) },
                random: media.random,
              },
              added.media_id,
            );
          } catch (error) {
            runtime.logger.error("photo_box_keep_after_commit_failed", {
              error: errorLabel(error),
            });
          }
        }
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(added, 201);
      },
    );
    app.post(
      "/v1/photo-box/:boxId",
      authenticate,
      photoBoxOn,
      validateWrite(ChangePhotoBoxPhoto, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.changeApiPhotoBoxPhoto(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("boxId"),
          c.get("writeInput"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(ApiPhotoBoxPhoto.parse(result.response.body), 200);
      },
    );
    // Vela's drafts of a question about a photo (ADR-61): nothing is stored, so no idempotency key;
    // absent, the route is 404 and the app offers only the family's own question.
    const photoQuestions = runtime.photoQuestions;
    if (photoQuestions !== undefined) {
      app.post(
        "/v1/families/:familyId/photo-box/question-drafts",
        authenticate,
        photoBoxOn,
        validateWrite(DraftPhotoQuestions, runtime.logger),
        checkActivity,
        withDatabase,
        async (c) => {
          const result = await photoQuestions.draft(
            {
              db: c.get("db"),
              clock: writes.clock,
              ai: photoQuestions.ai,
              media: runtime.media?.store ?? null,
              logger: {
                info: () => {},
                warn: (event, fields) => runtime.logger.error(event, fields),
                error: (event, fields) => runtime.logger.error(event, fields),
              },
              config: { photoQuestionAi: true },
            },
            c.get("session"),
            c.req.param("familyId"),
            c.get("writeInput"),
          );
          c.header("Cache-Control", "no-store");
          return c.json(ApiPhotoQuestionDrafts.parse(result), 200);
        },
      );
    }
    app.post(
      "/v1/photo-box/:boxId/remove",
      authenticate,
      photoBoxOn,
      validateWrite(RemovePhotoBoxPhoto, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.removeFromApiPhotoBox(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("boxId"),
          c.get("writeInput"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(ApiPhotoBoxRemoved.parse(result.response.body), 200);
      },
    );
    // Care (ADR-63), where it is on: 404 before any database where it is off.
    const careOn: MiddlewareHandler<RuntimeEnv> = async (c, next) => {
      if (runtime.capabilities?.care !== true) return c.json(NOT_FOUND, 404);
      await next();
      return c.res;
    };
    // Care (ADR-63): ask her, in her own chat, whether Vela may notice what she needs.
    app.post(
      "/v1/families/:familyId/care/ask",
      authenticate,
      careOn,
      validateWrite(AskCare, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.askCareConsent(
          {
            db: c.get("db"),
            clock: writes.clock,
            config: { care: runtime.capabilities?.care === true },
          },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("familyId"),
          c.get("writeInput"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean")
          throw new Error("Invalid API mutation response");
        await runAfterCommit(writes.nudges, result.after, writes.clock.now(), (event, fields) =>
          runtime.logger.error(event, fields),
        );
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(ApiCareAsked.parse(result.response.body), 200);
      },
    );
    // Care (ADR-63): a family member's tap on a need's card. "done" sends her a warm line in their
    // name; Vela orders nothing and handles no money.
    app.post(
      "/v1/care/:needId/actions",
      authenticate,
      careOn,
      validateWrite(CareActionInput, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.actOnCareNeed(
          {
            db: c.get("db"),
            clock: writes.clock,
            config: { care: runtime.capabilities?.care === true },
          },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("needId"),
          c.get("writeInput"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean")
          throw new Error("Invalid API mutation response");
        await runAfterCommit(writes.nudges, result.after, writes.clock.now(), (event, fields) =>
          runtime.logger.error(event, fields),
        );
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(ApiCareActed.parse(result.response.body), 200);
      },
    );
    // "Remind me to ask" (spec §12): a reminder exists only after this tap.
    app.post(
      "/v1/families/:familyId/reminders",
      authenticate,
      validateWrite(CreateReminder, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.createApiReminder(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("familyId"),
          c.get("writeInput"),
        );
        if (result.response.status !== 201 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(ApiReminder.parse(result.response.body), 201);
      },
    );
    app.post(
      "/v1/reminders/:reminderId/done",
      authenticate,
      validateWrite(FinishReminder, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.finishApiReminder(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("reminderId"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(ApiReminderDone.parse(result.response.body), 200);
      },
    );
    // "Ask them to look in" (ADR-36): the service reads the family from the event under its lock.
    app.post(
      "/v1/quiet/:quietEventId/ask-to-check",
      authenticate,
      validateWrite(AskToLookIn, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.askApiToLookIn(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("quietEventId"),
          c.get("writeInput"),
        );
        if (
          (result.response.status !== 200 && result.response.status !== 201) ||
          typeof result.replayed !== "boolean"
        ) {
          throw new Error("Invalid API mutation response");
        }
        const ask = ApiLookInAsk.parse(result.response.body);
        // Committed: now the message to them, in the organiser's name.
        await runAfterCommit(writes.nudges, result.after, writes.clock.now(), (event, fields) =>
          runtime.logger.error(event, fields),
        );
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(ask, result.response.status);
      },
    );
    // The link to share with someone nearby (ADR-36). Its answer is a credential, so, like her
    // phone's set-up, it is not kept in a receipt: a retry mints a new link that voids the old.
    const families = writes.families;
    if (families) {
      app.post(
        "/v1/nearby/:contactId/invite",
        authenticate,
        validateWrite(InviteNearby, runtime.logger),
        checkActivity,
        withDatabase,
        async (c) => {
          const invite = await writes.services.inviteApiNearby(
            {
              db: c.get("db"),
              clock: writes.clock,
              random: families.random,
              config: families.config,
            },
            c.get("session"),
            c.req.param("contactId"),
          );
          return c.json(ApiNearbyInvite.parse(invite), 201);
        },
      );
    }
    // The path names an exchange, not a family, so there is no family middleware here: the
    // service reads the family from the exchange under its row lock and answers 404 itself.
    app.post(
      "/v1/exchanges/:exchangeId/replies",
      authenticate,
      validateWrite(ComposeReply, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.replyToApiExchange(
          { db: c.get("db"), clock: writes.clock },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("exchangeId"),
          c.get("writeInput"),
        );
        // 200 is a reaction the member already gave (API contract: "a second … answers 200").
        const status = result.response.status;
        if ((status !== 201 && status !== 200) || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        const reply = ApiReply.parse(result.response.body);
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(reply, status);
      },
    );
    // Push (ADR-34): this installation's phone, registered or refreshed for the signed-in account,
    // and taken away at sign-out. Account-scoped: an unknown or deleted account is 404, and there
    // is no 403, since another account's installation answers `removed: false`. A phone leaving a
    // family with nobody to tell writes the founder's alert, handed to the queue after the commit.
    app.post(
      "/v1/me/devices",
      authenticate,
      validateWrite(RegisterPushDevice, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.registerApiPushDevice(
          { db: c.get("db"), clock: writes.clock, ...alerts },
          c.get("session"),
          c.get("writeKey"),
          c.get("writeInput"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        const device = ApiPushDevice.parse(result.response.body);
        await runAfterCommit(writes.nudges, result.after, writes.clock.now(), (event, fields) =>
          runtime.logger.error(event, fields),
        );
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(device, 200);
      },
    );
    app.post(
      "/v1/me/devices/:installationId/remove",
      authenticate,
      async (c, next) => {
        if (!INSTALLATION_ID.test(c.req.param("installationId"))) {
          return c.json(NOT_FOUND, 404);
        }
        await next();
        return c.res;
      },
      validateWrite(RemovePushDevice, runtime.logger),
      checkActivity,
      withDatabase,
      async (c) => {
        const result = await writes.services.removeApiPushDevice(
          { db: c.get("db"), clock: writes.clock, ...alerts },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("installationId"),
          c.get("writeInput"),
        );
        if (result.response.status !== 200 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        const removed = ApiPushDeviceRemoved.parse(result.response.body);
        await runAfterCommit(writes.nudges, result.after, writes.clock.now(), (event, fields) =>
          runtime.logger.error(event, fields),
        );
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(removed, 200);
      },
    );
    // A photo for an ask (ADR-33): the JPEG's own bytes, not JSON. Every cheap refusal comes before
    // the body is read: nowhere to keep it (503), the headers (400, 415, 413), the write limit and
    // the live session (429, 401), the family (404). Only then are up to 1 MiB read, for up to
    // 60 seconds, and the service cleans, stores and records it.
    app.post(
      "/v1/families/:familyId/media",
      authenticate,
      async (c, next) => {
        if (runtime.media === undefined) {
          const off: ApiErrorBody = {
            error: {
              code: "unavailable",
              message: "Photos are not switched on here.",
              details: { reason: runtime.mediaOff ?? "media_storage_off" },
            },
          };
          return c.json(off, 503);
        }
        await next();
        return c.res;
      },
      uploadHeaders<RuntimeEnv>(MAX_UPLOAD_BYTES),
      checkActivity,
      withDatabase,
      (c, next) =>
        createFamilyAuthorization<RuntimeEnv>((identity, familyId, requiredRole) =>
          runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
        )(c, next),
      async (c) => {
        const media = runtime.media;
        if (media === undefined) throw new Error("photo upload without a store");
        const body = await readUploadBody(
          c.req.raw,
          runtime.logger,
          MAX_UPLOAD_BYTES,
          MAX_UPLOAD_READ_MS,
          MAX_UPLOAD_READS,
        );
        if (!body.ok) return c.json(INVALID, body.status);
        const result = await writes.services.uploadApiMedia(
          {
            db: c.get("db"),
            clock: writes.clock,
            random: media.random,
            store: media.store,
            logger: runtime.logger,
          },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("familyId"),
          body.bytes,
        );
        if (result.response.status !== 201 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        const uploaded = ApiUploadedMedia.parse(result.response.body);
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(uploaded, 201);
      },
    );
    // A voice for a reply from the app (spec §14.1 A8): an `.m4a` of at most 3 MiB, kept as it is,
    // then named by the reply as `{voice}`; refused as a photo is, with its own reasons.
    app.post(
      "/v1/families/:familyId/voice",
      authenticate,
      async (c, next) => {
        if (runtime.media === undefined) {
          const off: ApiErrorBody = {
            error: {
              code: "unavailable",
              message: "Voices are not switched on here.",
              details: { reason: runtime.mediaOff ?? "media_storage_off" },
            },
          };
          return c.json(off, 503);
        }
        await next();
        return c.res;
      },
      uploadHeaders<RuntimeEnv>(MAX_VOICE_BYTES, M4A_CONTENT_TYPE),
      checkActivity,
      withDatabase,
      (c, next) =>
        createFamilyAuthorization<RuntimeEnv>((identity, familyId, requiredRole) =>
          runtime.services.authorizeFamilyAccess(c.get("db"), identity, familyId, requiredRole),
        )(c, next),
      async (c) => {
        const media = runtime.media;
        if (media === undefined) throw new Error("voice upload without a store");
        const body = await readUploadBody(
          c.req.raw,
          runtime.logger,
          MAX_VOICE_BYTES,
          MAX_UPLOAD_READ_MS,
          MAX_UPLOAD_READS,
        );
        if (!body.ok) return c.json(INVALID, body.status);
        const duration = Number(c.req.header("X-Duration-Ms") ?? "");
        const result = await writes.services.uploadApiVoice(
          {
            db: c.get("db"),
            clock: writes.clock,
            random: media.random,
            store: media.store,
            logger: runtime.logger,
          },
          c.get("session"),
          c.get("writeKey"),
          c.req.param("familyId"),
          body.bytes,
          Number.isFinite(duration) ? duration : null,
        );
        if (result.response.status !== 201 || typeof result.replayed !== "boolean") {
          throw new Error("Invalid API mutation response");
        }
        const uploaded = ApiUploadedVoice.parse(result.response.body);
        c.header("Idempotency-Replayed", result.replayed ? "true" : "false");
        return c.json(uploaded, 201);
      },
    );
  }
  app.notFound((c) => c.json(NOT_FOUND, 404));

  return app;
}
