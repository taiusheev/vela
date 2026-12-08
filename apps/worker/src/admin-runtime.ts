/**
 * The seam between the admin Worker and services (H2). The admin routes take an `AdminRuntime`, so
 * a test hands them fakes; `adminRuntime` is the only place the real admin actions and reads are
 * wired in.
 *
 * The admin Worker holds only `AdminDeps`. Its routes and `AdminServices` are typed on those ports,
 * so nothing in this Worker can reach for a channel, the media bucket, or the other queues: the
 * code does not compile. Services' own functions still take a whole `Deps`, so `servicesDeps` hands
 * them one in which every port the admin Worker was not given throws `PortNotGivenError`, naming
 * the port, the moment it is touched. A change in services that starts using one fails loudly on
 * the admin page (`request_failed` with `PortNotGivenError:<port>`) rather than doing nothing. The
 * push port is the one exception: it is `null`, push off, so no phone counts toward being told here
 * (ADR-34).
 */
import {
  type AddContactInput,
  type AdminCare,
  type AdminContext,
  type AdminOverview,
  addContact,
  addToRoster,
  approveFamily,
  type CareDecision,
  type CareReviewResult,
  type Config,
  type CreateInviteInput,
  createInvite,
  type DeadLetterRow,
  type Deps,
  deleteFamily,
  endAway,
  type FailedOutboundRow,
  type FamilyPage,
  loadAdminCare,
  loadAdminOverview,
  loadAdminTestWeek,
  loadAdminTrialOverview,
  loadAdminTrialReport,
  loadDeadLetters,
  loadFailedOutbound,
  loadFamilyPage,
  loadPilotFamilies,
  loadRoster,
  loadWaitlist,
  type MarkLeftResult,
  markDeceased,
  markLeft,
  type PilotFamilyEntry,
  type RecordConsentInput,
  type RecordContactConsentInput,
  type ReplayRequest,
  type RosterEntry,
  recordConsent,
  recordContactConsent,
  removeContact,
  removeFromRoster,
  requestDeadLetterReplay,
  reviewCareNeed,
  type SendWeeklyReadInput,
  type SendWeeklyReadResult,
  type SetAwayInput,
  sendWeeklyRead,
  setAway,
  setWeeklyFeedback,
  type TestWeekReport,
  type TrialOverview,
  type TrialReport,
  unapproveFamily,
} from "@vela/services";
import { type AccessVerifier, createAccessVerifier } from "./access.ts";
import { type AdminDeps, type AdminDepsHandle, buildAdminDeps } from "./deps.ts";
import type { AdminEnv } from "./env.ts";

/** What the admin waitlist page shows (`loadWaitlist`). */
export type WaitlistView = Awaited<ReturnType<typeof loadWaitlist>>;

/** Every services entry point the admin Worker calls, on the ports it holds (code design §9). */
export interface AdminServices {
  /** The test week as a checklist (launch gate 1). */
  loadAdminTestWeek(
    deps: AdminDeps,
    ctx: AdminContext,
    familyId: string,
  ): Promise<TestWeekReport | null>;
  loadAdminTrialReport(
    deps: AdminDeps,
    ctx: AdminContext,
    familyId: string,
    days: 7 | 30,
  ): Promise<TrialReport | null>;
  /** The trial's four numbers over every kept-light member (product week C2). */
  loadAdminTrialOverview(deps: AdminDeps, ctx: AdminContext, days: 7 | 30): Promise<TrialOverview>;
  loadAdminOverview(deps: AdminDeps, ctx: AdminContext): Promise<AdminOverview>;
  /** Jobs that failed every retry, without their content, and asking for one to be sent again. */
  loadDeadLetters(deps: AdminDeps): Promise<DeadLetterRow[]>;
  requestDeadLetterReplay(deps: AdminDeps, id: string): Promise<ReplayRequest>;
  loadFailedOutbound(deps: AdminDeps, ctx: AdminContext): Promise<FailedOutboundRow[]>;
  /** The website's waitlist: who asked to hear when Vela opens, newest first. */
  loadWaitlist(deps: AdminDeps): Promise<WaitlistView>;
  /** The trial roster the founder keeps (ADR-45): approved Telegram ids, and changes to it. */
  loadRoster(deps: AdminDeps): Promise<RosterEntry[]>;
  addToRoster(deps: AdminDeps, ctx: AdminContext, id: string): Promise<"added" | "already">;
  removeFromRoster(deps: AdminDeps, ctx: AdminContext, id: string): Promise<"removed" | "absent">;
  /** The closed test's families (ADR-52): every family, approved or waiting, and changes to it. */
  loadPilotFamilies(deps: AdminDeps): Promise<PilotFamilyEntry[]>;
  approveFamily(
    deps: AdminDeps,
    ctx: AdminContext,
    familyId: string,
  ): Promise<"approved" | "already">;
  unapproveFamily(
    deps: AdminDeps,
    ctx: AdminContext,
    familyId: string,
  ): Promise<"unapproved" | "absent">;
  loadFamilyPage(deps: AdminDeps, ctx: AdminContext, familyId: string): Promise<FamilyPage | null>;
  recordConsent(deps: AdminDeps, ctx: AdminContext, input: RecordConsentInput): Promise<void>;
  recordContactConsent(
    deps: AdminDeps,
    ctx: AdminContext,
    input: RecordContactConsentInput,
  ): Promise<void>;
  addContact(deps: AdminDeps, ctx: AdminContext, input: AddContactInput): Promise<void>;
  removeContact(deps: AdminDeps, ctx: AdminContext, contactId: string): Promise<void>;
  setAway(deps: AdminDeps, ctx: AdminContext, input: SetAwayInput): Promise<void>;
  endAway(deps: AdminDeps, ctx: AdminContext, awayPeriodId: string): Promise<void>;
  markLeft(deps: AdminDeps, ctx: AdminContext, memberId: string): Promise<MarkLeftResult>;
  markDeceased(deps: AdminDeps, ctx: AdminContext, memberId: string): Promise<void>;
  setWeeklyFeedback(
    deps: AdminDeps,
    ctx: AdminContext,
    input: { memberId: string; on: boolean },
  ): Promise<"changed" | "same">;
  deleteFamily(deps: AdminDeps, ctx: AdminContext, familyId: string): Promise<void>;
  sendWeeklyRead(
    deps: AdminDeps,
    ctx: AdminContext,
    input: SendWeeklyReadInput,
  ): Promise<SendWeeklyReadResult>;
  createInvite(deps: AdminDeps, ctx: AdminContext, input: CreateInviteInput): Promise<void>;
  /** Care (ADR-63): needs waiting for a check, the numbers, and the founder's approve or drop. */
  loadAdminCare(deps: AdminDeps, ctx: AdminContext): Promise<AdminCare>;
  reviewCareNeed(
    deps: AdminDeps,
    ctx: AdminContext,
    needId: string,
    decision: CareDecision,
  ): Promise<CareReviewResult>;
}

export interface AdminRuntime {
  readonly services: AdminServices;
  /** The admin ports for one request; the caller hands `close()` to `ctx.waitUntil`. */
  createDeps(env: AdminEnv): Promise<AdminDepsHandle>;
  /** Cloudflare Access: the admin identity, or null when the request carries no valid token. */
  readonly access: AccessVerifier;
}

/** A port services reached for that the admin Worker was not given; the code is the port. */
export class PortNotGivenError extends Error {
  override readonly name = "PortNotGivenError";
  readonly code: string;

  constructor(port: string) {
    super(`the admin Worker has no ${port} port`);
    this.code = port;
  }
}

function notGiven(port: string): never {
  throw new PortNotGivenError(port);
}

/**
 * Services' `Config` is the pilot Worker's. The admin Worker knows one field of it, the bot a new
 * invite's link opens; reading any other is reaching for a port. The founder's chat is one of them
 * (ADR-26 H2): what an admin action has to tell the founder, who is the one acting, it answers to
 * the page (`markLeft`'s `nobody_to_tell`).
 */
function adminConfig(telegramBotUsername: string, lineBasicId: string | null): Config {
  return {
    telegramBotUsername,
    lineBasicId,
    get adminConversationId(): never {
      return notGiven("config");
    },
    get environment(): never {
      return notGiven("config");
    },
    get regions(): never {
      return notGiven("config");
    },
    get publicBaseUrl(): never {
      return notGiven("config");
    },
    get privacyNoticeUrls(): never {
      return notGiven("config");
    },
    get privacyNoticeVersion(): never {
      return notGiven("config");
    },
    get memory(): never {
      return notGiven("config");
    },
    get book(): never {
      return notGiven("config");
    },
  };
}

/**
 * The `Deps` services' signatures ask for, made of the admin ports: the ports given are passed on
 * as they are, and every other one throws `PortNotGivenError` when it is used.
 */
export function servicesDeps(ports: AdminDeps): Deps {
  return {
    db: ports.db,
    clock: ports.clock,
    logger: ports.logger,
    scheduler: ports.scheduler,
    ai: ports.ai,
    queues: {
      outbound: ports.queues.outbound,
      media: { send: () => notGiven("queues.media") },
      understand: { send: () => notGiven("queues.understand") },
    },
    random: ports.random,
    // A port that throws, never `null`: `null` is MEDIA_STORAGE "off" (decision M), under which
    // services quietly keep no copy, and this Worker binds no bucket in any environment.
    media: {
      put: () => notGiven("media"),
      get: () => notGiven("media"),
      delete: () => notGiven("media"),
      head: () => notGiven("media"),
    },
    channels: { get: () => notGiven("channels") },
    // `null`, which services read as PUSH_SEND "off" (ADR-34). This Worker sends no push and
    // reads no receipt in any environment; what services decide from it here is whether a phone
    // counts toward an organiser who can be told, when the founder marks someone left and the page
    // says whether anyone is left to tell (`markLeft`, `organisersUnreachable`). With `null` only
    // Telegram counts: while push is off, as it is everywhere, that is the truth, and while it is
    // on the worst case is a warning the founder did not need, never one missed. A throwing port
    // would read as push on and count phones that no notice reaches.
    push: null,
    stt: { transcribe: () => notGiven("stt") },
    heartbeat: { ping: () => notGiven("heartbeat") },
    config: adminConfig(ports.telegramBotUsername, ports.lineBasicId),
  };
}

const services: AdminServices = {
  loadAdminTestWeek: (deps, ctx, familyId) => loadAdminTestWeek(servicesDeps(deps), ctx, familyId),
  loadAdminTrialReport: (deps, ctx, familyId, days) =>
    loadAdminTrialReport(servicesDeps(deps), ctx, familyId, days),
  loadAdminTrialOverview: (deps, ctx, days) =>
    loadAdminTrialOverview(servicesDeps(deps), ctx, days),
  loadAdminOverview: (deps, ctx) => loadAdminOverview(servicesDeps(deps), ctx),
  loadDeadLetters: (deps) => loadDeadLetters(deps),
  requestDeadLetterReplay: (deps, id) => requestDeadLetterReplay(servicesDeps(deps), id),
  loadFailedOutbound: (deps, ctx) => loadFailedOutbound(servicesDeps(deps), ctx),
  loadWaitlist: (deps) => loadWaitlist(deps.db),
  loadRoster: (deps) => loadRoster(deps),
  addToRoster: (deps, ctx, id) => addToRoster(deps, ctx, id),
  removeFromRoster: (deps, ctx, id) => removeFromRoster(deps, ctx, id),
  loadPilotFamilies: (deps) => loadPilotFamilies(deps),
  approveFamily: (deps, ctx, familyId) => approveFamily(servicesDeps(deps), ctx, familyId),
  unapproveFamily: (deps, ctx, familyId) => unapproveFamily(deps, ctx, familyId),
  loadFamilyPage: (deps, ctx, familyId) => loadFamilyPage(servicesDeps(deps), ctx, familyId),
  recordConsent: (deps, ctx, input) => recordConsent(servicesDeps(deps), ctx, input),
  recordContactConsent: (deps, ctx, input) => recordContactConsent(servicesDeps(deps), ctx, input),
  addContact: (deps, ctx, input) => addContact(servicesDeps(deps), ctx, input),
  removeContact: (deps, ctx, contactId) => removeContact(servicesDeps(deps), ctx, contactId),
  setAway: (deps, ctx, input) => setAway(servicesDeps(deps), ctx, input),
  endAway: (deps, ctx, awayPeriodId) => endAway(servicesDeps(deps), ctx, awayPeriodId),
  markLeft: (deps, ctx, memberId) => markLeft(servicesDeps(deps), ctx, memberId),
  markDeceased: (deps, ctx, memberId) => markDeceased(servicesDeps(deps), ctx, memberId),
  setWeeklyFeedback: (deps, ctx, input) => setWeeklyFeedback(servicesDeps(deps), ctx, input),
  deleteFamily: (deps, ctx, familyId) => deleteFamily(servicesDeps(deps), ctx, familyId),
  sendWeeklyRead: (deps, ctx, input) => sendWeeklyRead(servicesDeps(deps), ctx, input),
  createInvite: (deps, ctx, input) => createInvite(servicesDeps(deps), ctx, input),
  loadAdminCare: (deps, ctx) => loadAdminCare(servicesDeps(deps), ctx),
  reviewCareNeed: (deps, ctx, needId, decision) =>
    reviewCareNeed(servicesDeps(deps), ctx.admin, needId, decision),
};

export const adminRuntime: AdminRuntime = {
  services,
  createDeps: buildAdminDeps,
  access: createAccessVerifier(),
};
