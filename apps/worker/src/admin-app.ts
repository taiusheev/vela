/**
 * Every HTTP route the admin Worker serves (code design §9, H2): the founder's admin pages and
 * their forms under `/admin`, behind Cloudflare Access, and a redirect from `/` to them. Nothing
 * else answers here: the webhook, the notices, and `/healthz` are the pilot Worker's.
 *
 * Nothing here decides anything about a family: a route verifies the request, builds the admin
 * ports, calls services, and renders what came back. Services' entry points arrive through
 * `AdminRuntime`, so a test hands the routes fakes; only the error types and the channels a nearby
 * contact form may name are imported directly.
 */
import { CARE_DROP_REASONS, type CareDropReason, isIanaTimeZone } from "@vela/contracts";
import { NEARBY_CONTACT_CHANNELS } from "@vela/db";
import { type AddContactInput, type AdminContext, VelaError } from "@vela/services";
import { type Context, Hono } from "hono";
import { CARE_PATH, renderCare } from "./admin-care-page.ts";
import {
  ADMIN_PATH,
  familyHref,
  INVITE_COUNTRIES,
  noticeFor,
  renderFamilyPage,
  renderMessage,
  renderOverview,
  renderRoster,
  renderWaitlist,
} from "./admin-pages.ts";
import type { AdminRuntime } from "./admin-runtime.ts";
import { renderTestWeek } from "./admin-test-week-page.ts";
import { renderTrialOverview, renderTrialReport } from "./admin-trial-page.ts";
import { ConfigError } from "./config.ts";
import type { AdminDeps } from "./deps.ts";
import type { AdminEnv } from "./env.ts";
import { requestFailed } from "./request-errors.ts";

interface AdminAppEnv {
  Bindings: AdminEnv;
  Variables: {
    /** The `email` claim of the verified Access token; every `admin_access_log` row's `admin`. */
    admin: string;
  };
}

type AdminAppContext = Context<AdminAppEnv>;

/** Local time as a form's `datetime-local` gives it, read as UTC (the pages label the fields). */
const DATETIME_LOCAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** A wake time as the invite form takes it, as onboarding stores one. */
const WAKE_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** A refusal from services; the route needs nothing from it but the code, which decides the status. */
function domainErrorCode(error: unknown): VelaError["code"] | null {
  return error instanceof VelaError ? error.code : null;
}

function statusForDomainError(code: VelaError["code"]): 400 | 404 | 409 {
  if (code === "not_found") {
    return 404;
  }
  return code === "illegal_state" || code === "no_channel_link" ? 409 : 400;
}

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function optionalField(form: FormData, name: string): string | null {
  const value = field(form, name);
  return value === "" ? null : value;
}

/** A form the page itself would never send: a missing field, a value no input allows. */
class BadRequest extends Error {
  override readonly name = "BadRequest";
}

/**
 * A value one of the page's selects offers. Anything else is refused rather than read as one of
 * them: a missing answer read as "yes" would list a nearby contact who never agreed.
 */
function oneOf<const T extends string>(form: FormData, name: string, allowed: readonly T[]): T {
  const value = field(form, name);
  const found = allowed.find((option) => option === value);
  if (found === undefined) {
    throw new BadRequest(`${name} is not one of ${allowed.join(", ")}`);
  }
  return found;
}

/** The languages the consent forms offer. */
const CONSENT_LANGS = ["en", "zh-TW"] as const;

function instantField(form: FormData, name: string): Date {
  const value = field(form, name);
  const parsed = new Date(DATETIME_LOCAL.test(value) ? `${value}:00Z` : value);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequest(`${name} is not a time`);
  }
  return parsed;
}

/** The fields of the add-contact form's "Their yes" group, besides the number. */
const CONTACT_YES_FIELDS = ["consentAt", "textVersion", "lang", "consentChannel", "note"] as const;

/**
 * The contact's yes from the add-contact form (L8). A number arrives only inside a yes: with no
 * number the contact is a name, and a yes field filled without one is refused rather than dropped;
 * with a number, every field of the yes is required, so a number never arrives without its yes.
 */
function contactYes(form: FormData): AddContactInput["yes"] {
  const phone = field(form, "phone");
  if (phone === "") {
    const filled = CONTACT_YES_FIELDS.filter((name) => field(form, name) !== "");
    if (filled.length > 0) {
      throw new BadRequest(`${filled.join(", ")} given without the contact's number`);
    }
    return null;
  }
  const missing = CONTACT_YES_FIELDS.filter((name) => field(form, name) === "");
  if (missing.length > 0) {
    throw new BadRequest(`a number needs the contact's yes: ${missing.join(", ")} missing`);
  }
  return {
    phone,
    at: instantField(form, "consentAt"),
    textVersion: field(form, "textVersion"),
    lang: oneOf(form, "lang", CONSENT_LANGS),
    channel: field(form, "consentChannel"),
    evidence: { note: field(form, "note") },
  };
}

/** A time zone the founder typed: an IANA name, the one rule every member's zone follows. */
function timeZoneField(form: FormData, name: string): string {
  const value = field(form, name);
  if (!isIanaTimeZone(value)) {
    throw new BadRequest(`${name} is not an IANA time zone name`);
  }
  return value;
}

/** A wake time the founder typed, `HH:MM`. */
function wakeTimeField(form: FormData, name: string): string {
  const value = field(form, name);
  if (!WAKE_TIME.test(value)) {
    throw new BadRequest(`${name} is not a time like 07:30`);
  }
  return value;
}

/** The lines of a weekly read as the founder left them in the textarea. */
function lines(form: FormData, name: string): string[] {
  return field(form, name)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

function createAdminApp(runtime: AdminRuntime): Hono<AdminAppEnv> {
  const app = new Hono<AdminAppEnv>();

  /** The ports for one request; the connection closes after the response, on the request's time. */
  async function withDeps<T>(c: AdminAppContext, run: (deps: AdminDeps) => Promise<T>): Promise<T> {
    const handle = await runtime.createDeps(c.env);
    try {
      return await run(handle.deps);
    } finally {
      c.executionCtx.waitUntil(handle.close());
    }
  }

  // The Worker's bare address, as the founder types it, opens the overview.
  app.get("/", (c) => c.redirect(ADMIN_PATH, 302));

  const admin = new Hono<AdminAppEnv>();

  /**
   * Cloudflare Access covers this whole Worker at the edge; the Worker verifies the token again so
   * an Access application switched off or misconfigured opens nothing. A write must also come from
   * a form on this origin: a foreign or missing `Origin` is refused, so another site cannot post
   * one on the founder's behalf.
   */
  admin.use("*", async (c, next) => {
    const identity = await runtime.access(c.req.raw, c.env);
    if (identity === null) {
      // 401: nobody is signed in. A signed-in request from a foreign origin is 403 below.
      return renderMessage(
        401,
        "Not signed in",
        "This page needs a Cloudflare Access sign-in. Open it through the Access application.",
      );
    }
    c.set("admin", identity.email);
    if (c.req.method !== "GET") {
      const origin = c.req.header("Origin");
      // §9 names one origin, not a set: the origin of `PUBLIC_BASE_URL`, which is where the
      // founder's browser loaded the page from. Any other hostname the request arrived on is not
      // that origin.
      if (origin === undefined || origin !== publicOrigin(c.env.PUBLIC_BASE_URL)) {
        return renderMessage(
          403,
          "Refused",
          "This form was not sent from the admin page. Open the page again and retry.",
        );
      }
    }
    await next();
    return;
  });

  admin.get("/", async (c) => {
    const ctx: AdminContext = { admin: c.get("admin") };
    // One read after the other: both use the request's one database connection.
    const read = await withDeps(c, async (deps) => ({
      overview: await runtime.services.loadAdminOverview(deps, ctx),
      failedOutbound: await runtime.services.loadFailedOutbound(deps, ctx),
      deadLetters: await runtime.services.loadDeadLetters(deps),
    }));
    return renderOverview(read.overview, read.failedOutbound, read.deadLetters);
  });

  /**
   * The website's waitlist: addresses only, no family. Reading it records nothing in the access
   * log, which is about families; a person who asks to be removed is deleted from the database.
   */
  admin.get("/waitlist", async (c) => {
    const list = await withDeps(c, (deps) => runtime.services.loadWaitlist(deps));
    return renderWaitlist(list);
  });

  admin.get("/families/:familyId", async (c) => {
    const familyId = c.req.param("familyId");
    const ctx: AdminContext = { admin: c.get("admin") };
    try {
      const family = await withDeps(c, (deps) =>
        runtime.services.loadFamilyPage(deps, ctx, familyId),
      );
      if (family === null) {
        return renderMessage(404, "No such family", "Nothing is recorded under that address.");
      }
      return renderFamilyPage(family, noticeFor(c.req.query("result") ?? null));
    } catch (error) {
      // A mistyped or stale address is a bad address, not a failure of the Worker: services refuse
      // an id that is not a uuid before they look anything up, and that refusal reads as a status
      // here rather than as a 500 and an error in the log.
      const code = domainErrorCode(error);
      if (code === null) {
        throw error;
      }
      return renderMessage(
        statusForDomainError(code),
        "No such family",
        `That address is not a family (${code}).`,
      );
    }
  });

  admin.get("/families/:familyId/test-week", async (c) => {
    const familyId = c.req.param("familyId");
    const ctx: AdminContext = { admin: c.get("admin"), familyId };
    try {
      const report = await withDeps(c, (deps) =>
        runtime.services.loadAdminTestWeek(deps, ctx, familyId),
      );
      return report === null
        ? renderMessage(404, "No test week", "The family is unavailable or being deleted.")
        : renderTestWeek(report);
    } catch (error) {
      const code = domainErrorCode(error);
      if (code === null) throw error;
      return renderMessage(statusForDomainError(code), "No test week", "That address is invalid.");
    }
  });

  admin.get("/trial", async (c) => {
    const rawDays = c.req.query("days") ?? "30";
    const dayValues = c.req.queries("days") ?? [];
    if ((rawDays !== "7" && rawDays !== "30") || dayValues.length > 1) {
      return renderMessage(400, "Choose a report period", "Use seven or 30 complete local days.");
    }
    const ctx: AdminContext = { admin: c.get("admin") };
    const overview = await withDeps(c, (deps) =>
      runtime.services.loadAdminTrialOverview(deps, ctx, rawDays === "7" ? 7 : 30),
    );
    return renderTrialOverview(overview);
  });

  admin.get("/families/:familyId/trial", async (c) => {
    const familyId = c.req.param("familyId");
    const rawDays = c.req.query("days") ?? "30";
    const dayValues = c.req.queries("days") ?? [];
    if ((rawDays !== "7" && rawDays !== "30") || dayValues.length > 1) {
      return renderMessage(400, "Choose a report period", "Use seven or 30 complete local days.");
    }
    const ctx: AdminContext = { admin: c.get("admin"), familyId };
    try {
      const report = await withDeps(c, (deps) =>
        runtime.services.loadAdminTrialReport(deps, ctx, familyId, rawDays === "7" ? 7 : 30),
      );
      return report === null
        ? renderMessage(404, "No trial report", "The family is unavailable or being deleted.")
        : renderTrialReport(report);
    } catch (error) {
      const code = domainErrorCode(error);
      if (code === null) throw error;
      return renderMessage(
        statusForDomainError(code),
        "No trial report",
        "That report address is invalid.",
      );
    }
  });

  // ADR-63: the founder checks each need Vela noticed before the family sees it.
  admin.get("/care", async (c) => {
    const ctx: AdminContext = { admin: c.get("admin") };
    const data = await withDeps(c, (deps) => runtime.services.loadAdminCare(deps, ctx));
    return renderCare(data, c.req.query("result") ?? null);
  });

  admin.post("/care/:needId/approve", async (c) => {
    const form = await c.req.formData();
    const ctx: AdminContext = { admin: c.get("admin") };
    const line = field(form, "line");
    if (line === "" || line.length > 120) {
      return renderMessage(400, "Not saved", "The line must be 1 to 120 characters.");
    }
    const result = await withDeps(c, (deps) =>
      runtime.services.reviewCareNeed(deps, ctx, c.req.param("needId"), {
        approve: true,
        line,
        item: optionalField(form, "item"),
      }),
    );
    return c.redirect(`${CARE_PATH}?result=${result}`, 303);
  });

  admin.post("/care/:needId/drop", async (c) => {
    const form = await c.req.formData();
    const ctx: AdminContext = { admin: c.get("admin") };
    const reason = field(form, "reason");
    if (!(CARE_DROP_REASONS as readonly string[]).includes(reason)) {
      return renderMessage(400, "Not saved", "Choose why it is dropped.");
    }
    const result = await withDeps(c, (deps) =>
      runtime.services.reviewCareNeed(deps, ctx, c.req.param("needId"), {
        approve: false,
        reason: reason as CareDropReason,
      }),
    );
    return c.redirect(`${CARE_PATH}?result=${result}`, 303);
  });

  // ADR-45: the founder approves and removes trial participants' Telegram ids here.
  admin.get("/roster", async (c) => {
    const [entries, families] = await withDeps(c, (deps) =>
      Promise.all([runtime.services.loadRoster(deps), runtime.services.loadPilotFamilies(deps)]),
    );
    return renderRoster(entries, c.req.query("result") ?? null, families);
  });

  // ADR-52: the founder approves a whole family for the closed test, on any messenger.
  for (const [action, change] of [
    ["approve", "approveFamily"],
    ["unapprove", "unapproveFamily"],
  ] as const) {
    admin.post(`/roster/families/:familyId/${action}`, async (c) => {
      const ctx: AdminContext = { admin: c.get("admin") };
      const familyId = c.req.param("familyId");
      return rosterChange(c.redirect.bind(c), () =>
        withDeps(c, (deps) => runtime.services[change](deps, ctx, familyId)),
      );
    });
  }

  admin.post("/roster", async (c) => {
    const form = await c.req.formData();
    const ctx: AdminContext = { admin: c.get("admin") };
    return rosterChange(c.redirect.bind(c), () =>
      withDeps(c, (deps) => runtime.services.addToRoster(deps, ctx, field(form, "telegramUserId"))),
    );
  });

  admin.post("/roster/:id/remove", async (c) => {
    const ctx: AdminContext = { admin: c.get("admin") };
    const id = c.req.param("id");
    return rosterChange(c.redirect.bind(c), () =>
      withDeps(c, (deps) => runtime.services.removeFromRoster(deps, ctx, id)),
    );
  });

  // Technical plan 2.7: the founder asks for one dead job to be sent again; the pilot Worker's next
  // reconcile sends it, since only it holds every queue. Asking twice changes nothing.
  admin.post("/dead-letters/:id/replay", async (c) => {
    const id = c.req.param("id");
    const result = await withDeps(c, (deps) => runtime.services.requestDeadLetterReplay(deps, id));
    if (result === "not_found") {
      return renderMessage(404, "No such dead letter", "It may have been deleted after 14 days.");
    }
    return c.redirect(`${ADMIN_PATH}#dead-letters`, 303);
  });

  admin.post("/families/:familyId/:action", async (c) => {
    const familyId = c.req.param("familyId");
    const action = c.req.param("action");
    // Every id in the form must belong to the family the form was posted from; services refuse a
    // form that names another family's row.
    const ctx: AdminContext = { admin: c.get("admin"), familyId };
    const form = await c.req.formData();
    try {
      const result = await withDeps(c, (deps) =>
        runAction(runtime, deps, ctx, familyId, action, form),
      );
      if (result === null) {
        return renderMessage(404, "No such action", "That address is not an admin action.");
      }
      return c.redirect(`${familyHref(familyId)}?result=${result}`, 303);
    } catch (error) {
      if (error instanceof BadRequest) {
        return renderMessage(400, "Not saved", `${error.message}. Nothing was changed.`);
      }
      const code = domainErrorCode(error);
      if (code === null) {
        throw error;
      }
      return renderMessage(
        statusForDomainError(code),
        "Not saved",
        `The action was refused (${code}). Nothing was changed.`,
      );
    }
  });

  app.route(ADMIN_PATH, admin);

  app.notFound((c) => c.text("not found", 404));
  app.onError(requestFailed);

  return app;
}

/** A roster change, then back to the roster with what happened; an id no form allows is a 400. */
async function rosterChange(
  redirect: (location: string, status: 303) => Response,
  change: () => Promise<string>,
): Promise<Response> {
  try {
    const result = await change();
    return redirect(`${ADMIN_PATH}/roster?result=${result}`, 303);
  } catch (error) {
    const code = domainErrorCode(error);
    if (code === null) throw error;
    return renderMessage(
      statusForDomainError(code),
      "Not saved",
      "That is not a Telegram user id or a family that exists. Nothing was changed.",
    );
  }
}

/** The admin Worker's one handler, not optional, so a test that calls it always runs it. */
export interface AdminWorker extends ExportedHandler<AdminEnv> {
  fetch(request: Request, env: AdminEnv, ctx: ExecutionContext): Promise<Response>;
}

export function createAdminWorker(runtime: AdminRuntime): AdminWorker {
  const app = createAdminApp(runtime);
  return {
    async fetch(request, env, ctx) {
      return app.fetch(request, env, ctx);
    },
  };
}

/**
 * The one origin a form may be posted from. A `PUBLIC_BASE_URL` that does not parse is a
 * misconfigured deployment, not an origin nothing matches: it fails loudly, the way a missing var
 * does in `config.ts`, rather than refusing every form with a quiet 403.
 */
function publicOrigin(baseUrl: string): string {
  try {
    return new URL(baseUrl).origin;
  } catch {
    throw new ConfigError(
      "PUBLIC_BASE_URL",
      "PUBLIC_BASE_URL is not a URL: set the admin Worker's origin in the environment's vars in wrangler.admin.jsonc",
    );
  }
}

/**
 * One admin write per `ADMIN_ACTIONS` value except `view`, each calling the matching `admin.ts`
 * function with the Access identity. Returns the word the page shows afterwards, or null when the
 * address names no action.
 */
async function runAction(
  runtime: AdminRuntime,
  deps: AdminDeps,
  ctx: AdminContext,
  familyId: string,
  action: string,
  form: FormData,
): Promise<string | null> {
  const services = runtime.services;
  switch (action) {
    case "record_consent":
      await services.recordConsent(deps, ctx, {
        memberId: field(form, "memberId"),
        kind: oneOf(form, "kind", ["pilot", "privacy_notice"]),
        textVersion: field(form, "textVersion"),
        lang: oneOf(form, "lang", CONSENT_LANGS),
        channel: field(form, "channel"),
        givenAt: instantField(form, "givenAt"),
        evidence: { note: field(form, "note") },
      });
      return "done";
    case "record_contact_consent":
      await services.recordContactConsent(deps, ctx, {
        contactId: field(form, "contactId"),
        answer: oneOf(form, "answer", ["yes", "no"]),
        // Services refuse a yes without a number and a no with one.
        phone: optionalField(form, "phone"),
        at: instantField(form, "at"),
        textVersion: field(form, "textVersion"),
        lang: oneOf(form, "lang", CONSENT_LANGS),
        channel: field(form, "channel"),
        evidence: { note: field(form, "note") },
      });
      return "done";
    case "add_contact":
      await services.addContact(deps, ctx, {
        memberId: field(form, "memberId"),
        name: field(form, "name"),
        relation: optionalField(form, "relation"),
        channel: contactChannel(form),
        yes: contactYes(form),
      });
      return "done";
    case "remove_contact":
      await services.removeContact(deps, ctx, field(form, "contactId"));
      return "done";
    case "set_away":
      await services.setAway(deps, ctx, {
        memberId: field(form, "memberId"),
        setBy: field(form, "setBy"),
        from: field(form, "from"),
        until: optionalField(form, "until"),
      });
      return "done";
    case "end_away":
      await services.endAway(deps, ctx, field(form, "awayPeriodId"));
      return "done";
    case "mark_left":
      // For the kept-light member this puts her light out for good: nothing on the page, and
      // nothing she sends, turns it back on. Which member that is lives in the database, so every
      // departure is typed out, and the page sets her form apart.
      if (field(form, "confirm") !== "left") {
        throw new BadRequest("the departure was not confirmed");
      }
      // `nobody_to_tell` when that was the last organiser who could be told: the founder hears it
      // here, as the one acting, since this Worker holds no chat to send it to (flows §3.17).
      return services.markLeft(deps, ctx, field(form, "memberId"));
    case "weekly_feedback_off":
    case "weekly_feedback_on":
      await services.setWeeklyFeedback(deps, ctx, {
        memberId: field(form, "memberId"),
        on: action === "weekly_feedback_on",
      });
      return "done";
    case "mark_deceased":
      await services.markDeceased(deps, ctx, field(form, "memberId"));
      return "done";
    case "delete_family":
      // A family is deleted within 24 hours of this click, so the word is typed out first.
      if (field(form, "confirm") !== "delete") {
        throw new BadRequest("the deletion was not confirmed");
      }
      await services.deleteFamily(deps, ctx, familyId);
      return "done";
    case "send_weekly_read":
      return services.sendWeeklyRead(deps, ctx, {
        weeklyReadId: field(form, "weeklyReadId"),
        lines: lines(form, "lines"),
        suggestion: field(form, "suggestion"),
        // Her health words go only when the founder saw them on the page and left them ticked.
        includeHealth: form.get("includeHealth") === "on",
        // ADR-48: each organiser's own feedback, from the box named after their member id.
        feedback: Object.fromEntries(
          [...form.entries()].flatMap(([name, value]) =>
            name.startsWith(FEEDBACK_FIELD) && typeof value === "string"
              ? [[name.slice(FEEDBACK_FIELD.length), value]]
              : [],
          ),
        ),
      });
    case "create_invite":
      // A new member, and a link that stops any earlier one working, so the word is typed out first.
      if (field(form, "confirm") !== "invite") {
        throw new BadRequest("the invite was not confirmed");
      }
      await services.createInvite(deps, ctx, {
        invitedBy: field(form, "invitedBy"),
        name: field(form, "name"),
        address: field(form, "address"),
        language: oneOf(form, "language", CONSENT_LANGS),
        country: oneOf(
          form,
          "country",
          INVITE_COUNTRIES.map((country) => country.code),
        ),
        timeZone: timeZoneField(form, "timeZone"),
        wakeTime: wakeTimeField(form, "wakeTime"),
        replacesMemberId: optionalField(form, "replacesMemberId"),
      });
      return "done";
    default:
      return null;
  }
}

/** The prefix of an organiser's feedback box on the weekly read form (ADR-48): `feedback:<member id>`. */
const FEEDBACK_FIELD = "feedback:";
function contactChannel(form: FormData): (typeof NEARBY_CONTACT_CHANNELS)[number] | null {
  const value = field(form, "channel");
  return NEARBY_CONTACT_CHANNELS.find((channel) => channel === value) ?? null;
}
