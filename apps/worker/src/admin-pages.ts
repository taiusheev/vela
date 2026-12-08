/**
 * The founder's two server-rendered pages (code design §9, flows §3.17). The overview carries no
 * family content at all: states, times, kinds, counts, the codes of failed sends, and LINE's
 * monthly count. The family page carries the records the founder needs to act on — summaries, flag
 * quotes, AI outputs — and every write on it is a POST form to `/admin/families/:familyId/:action`.
 *
 * Nothing here queries or decides: it renders what `@vela/services` returned, escaped.
 */
import type { WeeklyNotePattern } from "@vela/contracts";
import type {
  AdminAiWatch,
  AdminOverview,
  AdminOverviewRow,
  AiWatchCounts,
  DeadLetterRow,
  FailedOutboundRow,
  FamilyPage,
  PilotFamilyEntry,
  QuietPrecisionMonth,
} from "@vela/services";
import { type Html, html, page, type Renderable } from "./html.ts";

const DASH = "—";

/**
 * The two paths, as `ADMIN_OVERVIEW_PATH` and `familyPagePath` in `@vela/services` shape them:
 * `adminLink` puts the family one in every admin message, so the two must stay the same. They are
 * repeated rather than imported because this file keeps the services module graph (and with it
 * the Postgres driver) out of the pages and their tests.
 */
export const ADMIN_PATH = "/admin";

/**
 * The countries the invite form offers: onboarding's (`COUNTRIES` in services' onboarding.ts), with
 * ZZ for Other, so a member invited again is described as onboarding would have described her.
 */
export const INVITE_COUNTRIES: readonly { readonly code: string; readonly label: string }[] = [
  { code: "TW", label: "Taiwan" },
  { code: "VN", label: "Vietnam" },
  { code: "US", label: "United States" },
  { code: "GB", label: "United Kingdom" },
  { code: "CA", label: "Canada" },
  { code: "AU", label: "Australia" },
  { code: "SG", label: "Singapore" },
  { code: "JP", label: "Japan" },
  { code: "DE", label: "Germany" },
  { code: "IN", label: "India" },
  { code: "ZZ", label: "Other" },
];

function instant(value: Date | null): string {
  return value === null ? DASH : value.toISOString().replace(".000Z", "Z");
}

function text(value: string | null): string {
  return value === null || value === "" ? DASH : value;
}

function flag(value: boolean): string {
  return value ? "yes" : "no";
}

function json(value: unknown, limit: number): string {
  if (value === null || value === undefined) {
    return DASH;
  }
  const serialised = JSON.stringify(value);
  return serialised.length > limit ? `${serialised.slice(0, limit)}…` : serialised;
}

function table(headings: readonly string[], rows: readonly Renderable[]): Html {
  if (rows.length === 0) {
    return html`<p class="muted">None.</p>`;
  }
  return html`<table><thead><tr>${headings.map((heading) => html`<th>${heading}</th>`)}</tr></thead>
<tbody>${rows}</tbody></table>`;
}

/** The id is encoded: it reaches here from a path and leaves in an href and a `Location`. */
export function familyHref(familyId: string): string {
  return `${ADMIN_PATH}/families/${encodeURIComponent(familyId)}`;
}

// The overview --------------------------------------------------------------------------------------

function overviewRow(row: AdminOverviewRow): Html {
  const kept = row.keptLight;
  const today = row.today;
  const quiet = row.quiet;
  return html`<tr>
<td><a href="${familyHref(row.family.id)}">${row.family.name}</a><br><span class="muted">${row.family.region} · ${row.family.language}${row.family.deletedAt === null ? null : html` · <b>deletion requested</b>`}</span></td>
<td>${kept === null ? DASH : html`${kept.status}${kept.lightOn ? ", light on" : ", light off"}<br><span class="muted">${kept.tz} · ${kept.localToday}</span>`}</td>
<td>${kept === null ? DASH : instant(kept.nextWakeAt)}</td>
<td>${today === null ? DASH : html`${today.type} · ${today.state}`}</td>
<td>${today === null ? DASH : html`sent ${instant(today.deliveredAt)}<br>failed ${instant(today.deliveryFailedAt)}<br>repeat ${instant(today.repeatedAt)}<br>answered ${instant(today.answeredAt)}`}</td>
<td>${quiet === null ? DASH : html`open ${instant(quiet.openedAt)}<br>notices ${quiet.notifyCount}<br>wait ${instant(quiet.waitUntil)}<br>${text(quiet.outcome)} ${instant(quiet.resolvedAt)}<br>useful ${quiet.useful === null ? DASH : quiet.useful ? "yes" : "no"}`}</td>
<td>${row.answers.length === 0 ? DASH : row.answers.map((answer) => html`${answer.kind} · ${answer.understoodAt === null ? `not understood (${answer.processingAttempts})` : "understood"}${answer.flag ? " · flagged" : ""}<br>`)}</td>
<td class="num">${row.ai.calls} / ${row.ai.failures}</td>
</tr>`;
}

function failedOutboundRow(row: FailedOutboundRow): Html {
  return html`<tr>
<td>${instant(row.queuedAt)}</td>
<td><a href="${familyHref(row.family.id)}">${row.family.name}</a></td>
<td>${row.kind}<br><span class="muted">${row.id}</span></td>
<td><span class="muted">${row.memberId}</span></td>
<td>${row.status}</td>
<td class="num">${row.attempts}</td>
<td><code>${row.errorCode}</code></td>
</tr>`;
}

/**
 * The sends that did not go out, as services return them: ids, kind, state, attempts, and the
 * code in front of the stored error. What was sent, and the platform's own description, never
 * reach this page. The id matches the `what` of the view rows services write for this section.
 */
const DEAD_JOB_LABELS: Readonly<Record<string, string>> = {
  deliver: "A send",
  ingest_answer_media: "Her answer's media",
  ingest_exchange_media: "An ask's media",
  understand_answer: "Understanding an answer",
  handle_inbound: "An incoming LINE message (her words may be only here)",
};

function deadLetterRow(row: DeadLetterRow): Html {
  const state =
    row.replayedAt !== null
      ? html`Sent again ${instant(row.replayedAt)}`
      : row.replayRequestedAt !== null
        ? html`Replay asked ${instant(row.replayRequestedAt)}; the next reconcile sends it`
        : html`<form class="action" method="post" action="${ADMIN_PATH}/dead-letters/${row.id}/replay"><button type="submit">Send again once</button></form>`;
  return html`<tr><td>${instant(row.failedAt)}</td><td>${DEAD_JOB_LABELS[row.jobType] ?? row.jobType}</td><td>${state}</td></tr>`;
}

/**
 * Jobs that failed every retry (technical plan 2.7), kept 14 days. A replay sends the job again
 * once, through the pilot Worker's next reconcile. No job's content is shown.
 */
function deadLettersSection(rows: readonly DeadLetterRow[]): Html {
  return html`<section id="dead-letters"><h2>Dead letters</h2>
<p class="muted">Queue jobs that failed every retry, newest first, kept 14 days. Fix the cause first (the failed sends and the logs say what), then send a job again; a send or an answer's processing that already happened again through reconcile is not repeated, because every step checks what is already done.</p>
${
  rows.length === 0
    ? html`<p class="muted">No job has failed every retry.</p>`
    : table(["Failed (UTC)", "Job", "State"], rows.map(deadLetterRow))
}</section>`;
}

function failedOutboundSection(rows: readonly FailedOutboundRow[]): Html {
  return html`<section id="failed-outbound"><h2>Failed sends</h2>
<p class="muted">The most recent sends that failed or were dropped, newest first. The time is when the last attempt was due; the code is the platform's or the gateway's reason.</p>
${
  rows.length === 0
    ? html`<p class="muted">No send has failed or been dropped.</p>`
    : table(
        ["Last due (UTC)", "Family", "Kind", "Member", "Status", "Attempts", "Code"],
        rows.map(failedOutboundRow),
      )
}</section>`;
}

/**
 * LINE's month as the pilot Worker last read it (05-line-flows.md §6): the count, the limit, and
 * when it was read. No other LINE data is on any page.
 */
function lineQuotaSection(quota: AdminOverview["lineQuota"]): Html {
  const reading =
    quota === null
      ? "not read yet."
      : quota.limit === null
        ? `${quota.used} messages this month, with no limit, read at ${instant(quota.readAt)}.`
        : `${quota.used} of ${quota.limit} messages this month, read at ${instant(quota.readAt)}.`;
  return html`<section id="line-quota"><h2>LINE quota</h2>
<p>LINE: ${reading}</p>
<p class="muted">Read every 15 minutes where LINE is on. The founder hears at 70% and 90% of the limit, and when it is spent.</p></section>`;
}

/** `part` of `whole` as a whole percentage, or a dash with nothing to divide by. */
function share(part: number, whole: number): string {
  return whole === 0 ? DASH : `${Math.round((part / whole) * 100)}%`;
}

function precisionRow(month: QuietPrecisionMonth): Html {
  const { outcomes, useful } = month;
  return html`<tr>
<td>${month.month}</td>
<td class="num">${month.quietMornings}</td>
<td class="num">${month.notices}</td>
<td class="num">${month.open}</td>
<td class="num">${outcomes.answered_late}</td>
<td class="num">${outcomes.away}</td>
<td class="num">${outcomes.fine_known}</td>
<td class="num">${outcomes.true_concern}</td>
<td class="num">${outcomes.unknown}</td>
<td class="num">${share(outcomes.true_concern, month.notices)}</td>
<td class="num">${useful.yes} / ${useful.no}</td>
<td class="num">${share(useful.yes, useful.yes + useful.no)}</td>
</tr>`;
}

/**
 * Spec §8's precision accounting and §18's "> 60% marked useful", across every family by the UTC
 * month the quiet morning opened: counts only, no family named.
 */
function precisionSection(months: readonly QuietPrecisionMonth[]): Html {
  return html`<section id="precision"><h2>Precision</h2>
<p class="muted">Quiet mornings in every family by the month they opened (UTC). A notice is a quiet morning that told someone; outcomes and verdicts count notices only, and an open notice has neither yet. Precision is true concern ÷ notices; useful is the organisers' yes ÷ their yes and no. Targets (spec §18): under 4 notices per kept light a month by month 3, over 60% useful.</p>
${
  months.length === 0
    ? html`<p class="muted">No morning has been quiet in the last 12 months.</p>`
    : table(
        [
          "Month",
          "Quiet mornings",
          "Notices",
          "Open",
          "Answered late",
          "Away",
          "Fine, known",
          "True concern",
          "Unknown",
          "Precision",
          "Useful yes / no",
          "Useful",
        ],
        months.map(precisionRow),
      )
}</section>`;
}

function aiWatchCells(row: AiWatchCounts): Html {
  const failureRate = row.calls === 0 ? DASH : `${((row.failures / row.calls) * 100).toFixed(1)}%`;
  const ms = (value: number | null) => (value === null ? DASH : `${Math.round(value)} ms`);
  return html`<td>${row.calls}</td><td>${row.failures} (${failureRate})</td><td>US$${row.knownCostUsd.toFixed(6)} (${row.costRecorded}/${row.calls} recorded)</td><td>${ms(row.averageLatencyMs)}</td><td>${ms(row.p95LatencyMs)}</td><td>${row.latencyRecorded}/${row.calls}</td>`;
}

function aiWatchSection(data: AdminAiWatch): Html {
  const headings = [
    "Calls",
    "Failures (rate)",
    "Recorded estimated cost",
    "Average latency",
    "p95 latency",
    "Latency recorded",
  ];
  return html`<section id="ai-watch"><h2>AI cost and failures</h2>
<p>Seven UTC calendar days, read at ${instant(data.asOf)}. Today is partial. Costs are recorded estimates, not a provider bill; calls without a cost are omitted from the sum. Latency includes failed calls when recorded; p95 estimates the response time below which 95% of calls fall.</p>
${table(
  ["UTC day", ...headings],
  data.days.map((row) => html`<tr><td>${row.day}</td>${aiWatchCells(row)}</tr>`),
)}
<h3>Today's calls by kind (UTC)</h3>
${
  data.byCall.length === 0
    ? html`<p>No AI calls recorded today.</p>`
    : table(
        ["Call kind", ...headings],
        data.byCall.map((row) => html`<tr><td>${row.call}</td>${aiWatchCells(row)}</tr>`),
      )
}
<p class="muted">No family messages, prompts, outputs or provider error text are read for these totals. This view reports usage; it does not enforce a spending cap.</p></section>`;
}

export function renderOverview(
  overview: AdminOverview,
  failedOutbound: readonly FailedOutboundRow[],
  deadLetters: readonly DeadLetterRow[] = [],
): Response {
  const body = html`<h1>Vela admin</h1>
<p class="lede">Every family, as of this page load. No words from any family appear here: states, times, kinds, counts, and codes only. <a href="${ADMIN_PATH}/trial">The trial's four numbers</a> · <a href="${ADMIN_PATH}/care">Care: needs to check</a> · <a href="${ADMIN_PATH}/roster">The trial roster</a> · <a href="${ADMIN_PATH}/waitlist">The website's waitlist</a>.</p>
${table(
  [
    "Family",
    "Kept light",
    "Next wake",
    "Today",
    "Times (UTC)",
    "Quiet",
    "Answers today",
    "AI 24 h (calls / failures)",
  ],
  overview.families.map(overviewRow),
)}
${aiWatchSection(overview.aiWatch)}
${precisionSection(overview.precision)}
${lineQuotaSection(overview.lineQuota)}
${failedOutboundSection(failedOutbound)}
${deadLettersSection(deadLetters)}`;
  return page("Vela admin", body);
}

// The waitlist ------------------------------------------------------------------------------------

/** One person who asked on the website to hear when Vela opens. */
export interface WaitlistRow {
  readonly email: string;
  readonly language: string;
  readonly role: string | null;
  readonly createdAt: Date;
}

/** The website's waitlist (`/admin/waitlist`): counts by language, then every address, newest first. */
export function renderWaitlist(list: {
  readonly total: number;
  readonly byLanguage: Readonly<Record<string, number>>;
  readonly latest: readonly WaitlistRow[];
}): Response {
  const roles: Record<string, string> = {
    organiser: "for a parent",
    parent: "a parent",
    other: "curious",
  };
  const body = html`<p><a href="${ADMIN_PATH}">Back to the overview</a></p>
<h1>Waitlist</h1>
<p class="lede">People who asked on the website to hear when Vela opens: ${list.total} in all, ${list.byLanguage.en ?? 0} on the English page and ${list.byLanguage["zh-TW"] ?? 0} on the Chinese page. Use these addresses only to say Vela is open. To remove someone who asks, delete their row in the database.</p>
${table(
  ["Email", "Page", "Joining as", "Joined (UTC)"],
  list.latest.map(
    (row) =>
      html`<tr><td>${row.email}</td><td>${row.language}</td><td>${row.role === null ? DASH : (roles[row.role] ?? row.role)}</td><td>${instant(row.createdAt)}</td></tr>`,
  ),
)}`;
  return page("Waitlist · Vela admin", body);
}

// The trial roster ----------------------------------------------------------------------------------

const ROSTER_RESULTS: Record<string, string> = {
  added: "Approved. It counts from the next message.",
  already: "That id was already approved.",
  removed: "Removed. Their family's automatic work pauses; stop and deletion still answer them.",
  absent: "That id was not on the roster.",
  approved: "Family approved. It takes part from its next message, on Telegram or LINE.",
  unapproved:
    "Approval removed. The family's automatic work pauses; stop and deletion still answer.",
};

/** The English trial's approved Telegram ids (ADR-45), with a form to add one and a button to remove. */
export function renderRoster(
  entries: readonly { readonly telegramUserId: string; readonly addedAt: Date }[],
  result: string | null,
  families: readonly PilotFamilyEntry[] = [],
): Response {
  const path = `${ADMIN_PATH}/roster`;
  const note = result === null ? null : ROSTER_RESULTS[result];
  const body = html`<p><a href="${ADMIN_PATH}">Back to the overview</a></p>
<h1>Trial roster</h1>
<p class="lede">Telegram ids approved for the invitation-only trial: ${entries.length} here. Each person opens the trial bot, presses Start, sees their own numeric id, and sends it to you privately. Add it once you have checked who can join (plan/materials/pilot/README.md). Ids in the pilot Worker's private allowlist are approved too and are not listed here.</p>
${note === undefined || note === null ? null : html`<p class="notice">${note}</p>`}
<form class="action" method="post" action="${path}"><label>Telegram id<input name="telegramUserId" inputmode="numeric" pattern="[1-9][0-9]{0,12}" required></label><button type="submit">Approve</button></form>
${table(
  ["Telegram id", "Approved (UTC)", ""],
  entries.map(
    (entry) =>
      html`<tr><td>${entry.telegramUserId}</td><td>${instant(entry.addedAt)}</td><td><form method="post" action="${path}/${entry.telegramUserId}/remove"><button type="submit">Remove</button></form></td></tr>`,
  ),
)}
<h2>Families</h2>
<p class="lede">Since 9 November 2026 (ADR-62) each new family is approved the moment it is set up, and takes part on Telegram or LINE with everyone who joins it by its invite. Open each new family to see who it is, check where its people live and any citizenship limits, and remove its approval if it cannot take part: everything automatic for it stops at once. A family without approval (made before 9 November, or removed) gets nothing automatic, and her light does not start, until you approve it.</p>
${table(
  ["Family", "Started (UTC)", "Language", "People", "Messenger", "Approved (UTC)", ""],
  families.map(
    (family) =>
      html`<tr><td><a href="${familyHref(family.familyId)}">${family.familyId.slice(0, 8)}</a></td><td>${instant(family.createdAt)}</td><td>${family.language}</td><td>${family.members}</td><td>${family.messengers.length === 0 ? "none yet" : family.messengers.join(", ")}</td><td>${family.approvedAt === null ? "waiting" : instant(family.approvedAt)}</td><td><form method="post" action="${path}/families/${family.familyId}/${family.approvedAt === null ? "approve" : "unapprove"}"><button type="submit">${family.approvedAt === null ? "Approve" : "Remove approval"}</button></form></td></tr>`,
  ),
)}`;
  return page("Trial roster · Vela admin", body);
}

// The family page -----------------------------------------------------------------------------------

function hidden(name: string, value: string): Html {
  return html`<input type="hidden" name="${name}" value="${value}">`;
}

function actionForm(familyId: string, action: string, fields: Renderable, label: string): Html {
  return html`<form class="action" method="post" action="${familyHref(familyId)}/${action}">${fields}<button type="submit">${label}</button></form>`;
}

function consentFields(): Html {
  return html`<label>Text version<input name="textVersion" value="pilot-2026-09" required></label>
<label>Language<select name="lang"><option value="en">en</option><option value="zh-TW">zh-TW</option></select></label>
<label>Channel<input name="channel" value="telegram" required></label>
<label>Note (evidence)<input name="note" required></label>`;
}

/**
 * One departure, typed out before it is sent (the route checks the word): the kept-light member's
 * cannot be undone, and a one-click button beside a sibling's is an easy slip.
 */
function markLeftForm(familyId: string, { member }: FamilyPage["members"][number]): Html {
  return actionForm(
    familyId,
    "mark_left",
    html`${hidden("memberId", member.id)}<label>Type <code>left</code> to confirm<input name="confirm" required></label>`,
    `Mark ${member.displayName} left`,
  );
}

function membersSection(data: FamilyPage): Html {
  const rows = data.members.map(
    ({ member, link }) => html`<tr>
<td>${member.displayName}<br><span class="muted">${member.id}</span></td>
<td>${member.role}${member.lightOn ? " · kept light" : ""}</td>
<td>${member.status}${member.leftAt === null ? null : html`<br><span class="muted">left ${instant(member.leftAt)}</span>`}</td>
<td>${member.language} · ${member.tz}<br><span class="muted">arrival ${member.arrivalTime} · starts ${text(member.lightStartsOn)}</span></td>
<td>${link === null ? "no Telegram link" : link.blockedAt === null ? "linked" : `blocked ${instant(link.blockedAt)}`}</td>
<td>${instant(member.lightConsentedAt)}</td>
</tr>`,
  );
  const keptLight = data.members.filter(({ member }) => member.lightOn);
  // Services clear the schedule of a member whose light is on or who has consented, so those
  // departures are set apart; marking deceased stays with a light that is on.
  const leavingLight = data.members.filter(isKeptLight);
  const leavingOthers = data.members.filter((entry) => !isKeptLight(entry));
  return html`<section id="members"><h2>Members</h2>
${table(["Member", "Role", "Status", "Local", "Channel", "Consented"], rows)}
<h3>Record a consent</h3>
${actionForm(
  data.family.id,
  "record_consent",
  html`<label>Member<select name="memberId">${data.members.map(({ member }) => html`<option value="${member.id}">${member.displayName}</option>`)}</select></label>
<label>Kind<select name="kind"><option value="pilot">pilot</option><option value="privacy_notice">privacy_notice</option></select></label>
<label>Given at (UTC)<input type="datetime-local" name="givenAt" required></label>
${consentFields()}`,
  "Record consent",
)}
<h3>Weekly feedback</h3>
<p class="muted">Feedback on an organiser's own messages in their weekly read (ADR-48). Turn it off when they ask; the next weekly read carries none for them, in their chat or the app.</p>
${data.members
  .filter(({ member }) => member.role === "organiser" && member.leftAt === null)
  .map(({ member }) =>
    member.weeklyFeedback
      ? actionForm(
          data.family.id,
          "weekly_feedback_off",
          hidden("memberId", member.id),
          `Stop ${member.displayName}'s feedback`,
        )
      : actionForm(
          data.family.id,
          "weekly_feedback_on",
          hidden("memberId", member.id),
          `Resume ${member.displayName}'s feedback`,
        ),
  )}
<h3>Mark a member left</h3>
<p class="muted">They leave the turn rotation, and retention deletes them 30 days on. Someone with the member role who takes part in the group again becomes active.</p>
${leavingOthers.map((entry) => markLeftForm(data.family.id, entry))}
${
  leavingLight.length === 0
    ? null
    : html`<h3>Mark the kept-light member left</h3><p class="muted">Her light goes out for good: her schedule is cleared, the family's queued messages are dropped, and her own messages are ignored, so nothing on this page and nothing she sends switches it back on. Retention deletes her 30 days on.</p>
${leavingLight.map((entry) => markLeftForm(data.family.id, entry))}`
}
${
  keptLight.length === 0
    ? null
    : html`<h3>Mark the kept-light member deceased</h3><p class="muted">Nothing is sent to anyone, and no arrival, repeat, quiet notice, or turn prompt follows.</p>
${keptLight.map(({ member }) => actionForm(data.family.id, "mark_deceased", hidden("memberId", member.id), `Mark ${member.displayName} deceased`))}`
}
</section>`;
}

function consentsSection(data: FamilyPage): Html {
  const rows = data.consents.map(
    (consent) => html`<tr>
<td>${consent.kind}</td>
<td>${consent.answer}</td>
<td><span class="muted">${consent.subjectRef}</span></td>
<td>${consent.textVersion} · ${consent.lang} · ${consent.channel}</td>
<td>${instant(consent.givenAt)}</td>
<td>${instant(consent.withdrawnAt)}</td>
<td>${instant(consent.subjectDeletedAt)}</td>
<td>${json(consent.evidence, 300)}</td>
</tr>`,
  );
  return html`<section id="consents"><h2>Consents</h2>
<p class="muted">Each answer is kept as a proof. Once the person it is about is deleted, it keeps only ids, the text version, and the text's hash.</p>
${table(["Kind", "Answer", "Subject", "Text", "Given", "Withdrawn", "Subject deleted", "Evidence"], rows)}</section>`;
}

/** Services' rule for a kept-light member: the light is on, or she has consented and it is off. */
function isKeptLight({ member }: FamilyPage["members"][number]): boolean {
  return member.lightOn || member.lightConsentedAt !== null;
}

/**
 * Whose contacts these are, as the add-contact select offers them: every member of the family, as
 * `addContact` accepts, kept-light members first so the option already chosen is hers. Filtering to
 * the light alone would empty the select in exactly the window the founder needs it — between her
 * invitation and her Yes, which is when the onboarding call collects these numbers.
 */
function contactMembers(data: FamilyPage): FamilyPage["members"] {
  return [
    ...data.members.filter(isKeptLight),
    ...data.members.filter((entry) => !isKeptLight(entry)),
  ];
}

function contactsSection(data: FamilyPage): Html {
  const rows = data.nearbyContacts.map(
    (contact) => html`<tr>
<td>${contact.name}<br><span class="muted">${text(contact.relation)}</span></td>
<td>${contact.externalId === null ? text(contact.phone) : "Telegram account"}</td>
<td>${text(contact.channel)}${contact.inviteTokenHash === null ? "" : html`<br><span class="muted">link sent ${instant(contact.consentRequestedAt)}</span>`}</td>
<td>${instant(contact.consentedAt)}</td>
<td>${instant(contact.declinedAt)}</td>
<td>${actionForm(data.family.id, "record_contact_consent", html`${hidden("contactId", contact.id)}<label>Answer<select name="answer"><option value="yes">yes</option><option value="no">no</option></select></label><label>Phone (with a yes; empty with a no)<input name="phone"></label><label>At (UTC)<input type="datetime-local" name="at" required></label>${consentFields()}`, "Record")}
${actionForm(data.family.id, "remove_contact", hidden("contactId", contact.id), "Remove")}</td>
</tr>`,
  );
  return html`<section id="contacts"><h2>Nearby contacts</h2>
<p class="muted">A contact is listed in a quiet notice only after they have said yes themselves. Their number, or their Telegram account, is stored only with that yes, and a no removes it. Vela writes to them only after they open the link an organiser sent them, and then only when an organiser asks them to look in (ADR-36).</p>
${table(["Name", "Reach", "Channel", "Consented", "Declined", "Actions"], rows)}
<h3>Add a contact</h3>
${actionForm(
  data.family.id,
  "add_contact",
  html`<label>Member they are near<select name="memberId">${contactMembers(data).map((entry) => html`<option value="${entry.member.id}">${entry.member.displayName}${isKeptLight(entry) ? " · kept light" : ""}</option>`)}</select></label>
<label>Name<input name="name" required></label>
<label>Relation<input name="relation"></label>
<label>Channel<select name="channel"><option value="">none</option><option value="line">line</option><option value="whatsapp">whatsapp</option><option value="telegram">telegram</option><option value="sms">sms</option></select></label>
<fieldset><legend>Their yes (leave all of it empty to add a name alone)</legend>
<label>Phone<input name="phone"></label>
<label>Said yes at (UTC)<input type="datetime-local" name="consentAt"></label>
<label>Text version<input name="textVersion" placeholder="nearby-contact-consent.en@1"></label>
<label>Language<select name="lang"><option value="">—</option><option value="en">en</option><option value="zh-TW">zh-TW</option></select></label>
<label>Channel of the yes<input name="consentChannel" placeholder="line"></label>
<label>Note (evidence)<input name="note"></label>
</fieldset>`,
  "Add contact",
)}</section>`;
}

/**
 * Inviting again (flows §3.17, `create_invite`), offered only while the family can be invited: it
 * has not asked to be deleted, and nobody's light is on or was consented to. A No deleted her
 * profile, so the form asks again what onboarding asked. The page names the never-consented invited
 * member it showed, if any, so a form sent twice changes nothing the second time.
 */
function inviteSection(data: FamilyPage): Html | null {
  const lit = data.members.some(isKeptLight);
  if (data.family.deletedAt !== null || lit) {
    return null;
  }
  const waiting = data.members.find(
    ({ member }) => member.status === "invited" && member.lightConsentedAt === null,
  );
  const organisers = data.members.filter(({ member }) => member.role === "organiser");
  return html`<section id="invite"><h2>Invite again</h2>
<p class="muted">Creates a new invited member and a link that works for 7 days. The link goes to the organiser in their Telegram chat, never to this page${waiting === undefined ? "" : html`, and ${waiting.member.displayName}'s earlier link stops working: she is replaced, and her nearby contacts move to the new member`}.</p>
${actionForm(
  data.family.id,
  "create_invite",
  html`${hidden("replacesMemberId", waiting?.member.id ?? "")}
<label>Organiser who asked<select name="invitedBy">${organisers.map(({ member }) => html`<option value="${member.id}">${member.displayName}</option>`)}</select></label>
<label>What the family calls her<input name="name" maxlength="40" required></label>
<label>How Vela greets her<input name="address" maxlength="60" required></label>
<label>Language<select name="language"><option value="en">English</option><option value="zh-TW">繁體中文</option></select></label>
<label>Country<select name="country">${INVITE_COUNTRIES.map((country) => html`<option value="${country.code}">${country.label}</option>`)}</select></label>
<label>Time zone (an IANA name, like Asia/Taipei)<input name="timeZone" required></label>
<label>Wake time (HH:MM)<input name="wakeTime" pattern="[0-2][0-9]:[0-5][0-9]" required></label>
<label>Type <code>invite</code> to confirm<input name="confirm" required></label>`,
  "Create the invite",
)}</section>`;
}

function awaySection(data: FamilyPage): Html {
  const rows = data.awayPeriods.map(
    (period) => html`<tr>
<td>${period.fromDate} → ${text(period.toDate)}</td>
<td>${period.source}</td>
<td>${instant(period.endedAt)}</td>
<td>${period.endedAt === null ? actionForm(data.family.id, "end_away", hidden("awayPeriodId", period.id), "End") : null}</td>
</tr>`,
  );
  const organisers = data.members.filter(({ member }) => member.role === "organiser");
  return html`<section id="away"><h2>Away periods</h2>
${table(["Dates", "Source", "Ended", ""], rows)}
<h3>Set away</h3>
${actionForm(
  data.family.id,
  "set_away",
  html`<label>Member<select name="memberId">${data.members.map(({ member }) => html`<option value="${member.id}">${member.displayName}</option>`)}</select></label>
<label>Asked by<select name="setBy">${organisers.map(({ member }) => html`<option value="${member.id}">${member.displayName}</option>`)}</select></label>
<label>From<input type="date" name="from" required></label>
<label>Until (open ended if empty)<input type="date" name="until"></label>`,
  "Set away",
)}</section>`;
}

function answerRow(answer: FamilyPage["answers"][number]): Html {
  return html`<tr id="answer-${answer.id}">
<td>${text(answer.scheduledFor)}<br><span class="muted">${instant(answer.receivedAt)}</span></td>
<td>${answer.kind}</td>
<td>${text(answer.summary)}</td>
<td>${answer.moodWords.length === 0 ? DASH : answer.moodWords.join(", ")}</td>
<td>${answer.understoodAt === null ? `no (${answer.processingAttempts} attempts)` : "yes"}</td>
<td>${flag(answer.flag)}</td>
</tr>`;
}

const ANSWER_HEADINGS = ["Day", "Kind", "Summary", "Mood", "Understood", "Flag"] as const;

function answersSection(data: FamilyPage): Html {
  return html`<section id="answers"><h2>Answers</h2>
${table(ANSWER_HEADINGS, data.answers.map(answerRow))}

<h2 id="flags">Flagged answers</h2>
<p class="muted">Organisers already received her words; this is the record behind the admin message.</p>
${table(
  ["Day", "Kind", "Summary", "Reason", "Flag"],
  data.flagged.map(
    (answer) => html`<tr id="flag-${answer.id}">
<td>${text(answer.scheduledFor)}<br><span class="muted">${instant(answer.receivedAt)}</span></td>
<td>${answer.kind}</td>
<td>${text(answer.summary)}</td>
<td>${text(answer.flagReason)}</td>
<td>${flag(answer.flag)}</td>
</tr>`,
  ),
)}

<h2 id="not-understood">Answers the re-run could not read</h2>
${table(ANSWER_HEADINGS, data.notUnderstood.map(answerRow))}
</section>`;
}

const ASK_TYPE_NAMES: Readonly<Record<string, string>> = {
  question: "questions",
  photo_choice: "photo choices",
  voice_note: "voice notes from the family",
  word: "words to teach",
  story: "story questions",
  recipe: "recipes",
  memory_photo: "old photos",
  vote: "votes",
};

const FORM_NAMES: Readonly<Record<string, string>> = {
  voice: "voice messages",
  words: "written answers",
  taps: "taps",
  photos: "photos",
};

const LENGTH_NAMES: Readonly<Record<string, string>> = {
  word: "a word or two",
  few_words: "a few words",
  sentence: "a sentence or two",
  few_sentences: "a few sentences",
  long: "long messages",
};

/** "Tue 20 Oct", the way the founder reads a date of the week. */
function shortDay(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function shortDays(dates: readonly string[]): string {
  return dates.map(shortDay).join(", ");
}

function quoted(items: readonly string[]): string {
  return items.map((item) => `"${item}"`).join(", ");
}

/** A pattern as the founder checks it against the draft lines: the fact and its specifics. */
export function describePattern(pattern: WeeklyNotePattern): string {
  switch (pattern.kind) {
    case "answer_time":
      return [
        `Answered ${pattern.direction} than usual: around ${pattern.thisWeek} this week, usually ${pattern.usual}`,
        pattern.secondWeek ? ", for a second week" : "",
        pattern.standout === null
          ? ""
          : `; ${pattern.direction === "later" ? "latest" : "earliest"} ${shortDay(pattern.standout.date)} at ${pattern.standout.time}`,
        ".",
      ].join("");
    case "answer_form":
      return [
        pattern.more === null
          ? null
          : `more ${FORM_NAMES[pattern.more]} (${shortDays(pattern.moreDates)})`,
        pattern.fewer === null ? null : `fewer ${FORM_NAMES[pattern.fewer]}`,
      ]
        .filter((part) => part !== null)
        .join(" and ")
        .replace(/^./, (first) => first.toUpperCase())
        .concat(" than usual.");
    case "answer_length":
      return `Answers ran ${LENGTH_NAMES[pattern.thisWeek]} this week; usually ${LENGTH_NAMES[pattern.usual]}.`;
    case "voice_length":
      return `Voice messages about ${pattern.thisWeekSeconds} seconds this week; usually about ${pattern.usualSeconds}.`;
    case "drew_out":
      return `Fullest answers came to ${ASK_TYPE_NAMES[pattern.askType] ?? pattern.askType} (${shortDays(pattern.dates)}).`;
    case "came_back_to":
      return pattern.span === "days"
        ? `Came back to "${pattern.text}" on ${pattern.times} days (${shortDays(pattern.dates)}).`
        : `"${pattern.text}" came up ${pattern.times} weeks in a row (this week ${shortDays(pattern.dates)}).`;
    case "usual_absent":
      return `Usually part of the week, not this week: ${quoted(pattern.items)}.`;
    case "new_mentions":
      return `New this week, not in the four weeks before: ${quoted(pattern.items)}.`;
  }
}

function patternsFound(patterns: readonly WeeklyNotePattern[]): Html {
  return patterns.length === 0
    ? html`<p class="muted">Vela found no pattern against her earlier weeks.</p>`
    : html`<p class="muted">What Vela found against her earlier weeks; the draft lines word these, and she can read the lines:</p>
<ul>${patterns.map((pattern) => html`<li>${describePattern(pattern)}</li>`)}</ul>`;
}

/**
 * Her own health words that came up more than once (ADR-47), shown as they would go out, with a box
 * to leave them out. Her words are not editable; nothing shows without her yes for the weekly read.
 */
function healthChoice(lines: readonly string[]): Html | null {
  return lines.length === 0
    ? null
    : html`<p class="muted">Her own health words, with her yes for the weekly read. Not editable; they go after 30 days, and she sees them too:</p>
<pre>${lines.join("\n")}</pre>
<label><input type="checkbox" name="includeHealth" checked> Include these lines</label>`;
}

const READING_ABOUT = { elder: "about her", family: "about the family", between: "between them" };

/**
 * ADR-48: what may lie beneath the week's words, as the model read them and code checked every quote
 * against the week's messages. Only the founder sees this: it is never sent, never shown to her,
 * and never in the app.
 */
function insightReadings(readings: FamilyPage["weeklyReads"][number]["readings"]): Html | null {
  return readings.length === 0
    ? null
    : html`<p><strong>Only you see this.</strong> <span class="muted">What may lie beneath the words this week: a possibility, not a fact, each resting on the words quoted. Never sent; cleared 30 days after the week.</span></p>
<ul>${readings.map(
        (reading) =>
          html`<li>${reading.reading} <span class="muted">(${READING_ABOUT[reading.about]}; ${reading.sureness === "fairly_clear" ? "fairly clear" : "tentative"}; ${reading.quotes.map((quote) => `“${quote.text}” ${shortDay(quote.date)}`).join(", ")})</span></li>`,
      )}</ul>`;
}

/**
 * ADR-48: one box per organiser who would receive the read, prefilled with their draft feedback on
 * their own messages; it goes only in that organiser's copy, and an empty box sends none.
 */
function feedbackBoxes(feedback: FamilyPage["weeklyReads"][number]["feedback"]): Html | null {
  return feedback.length === 0
    ? null
    : html`<p class="muted">Feedback on each organiser's own messages. It goes only in that person's copy, after the read; edit it freely, and an empty box sends none.</p>
${feedback.map(
  (entry) =>
    html`<label>Just for ${entry.name}<textarea name="feedback:${entry.memberId}">${entry.text}</textarea></label>`,
)}`;
}

function weeklyReadsSection(data: FamilyPage): Html {
  const reads = data.weeklyReads.map((entry) => {
    const { read } = entry;
    const sent = read.sentAt !== null;
    return html`<article id="weekly-read-${read.id}">
<h3>Week ${read.weekStart} → ${entry.weekEnd}${sent ? html` <span class="muted">sent ${instant(read.sentAt)}</span>` : null}</h3>
<p class="muted">Counts and family lines, as organisers will read them (not editable; she never sees these):</p>
<pre>${text(entry.countLines)}</pre>
${sent ? null : patternsFound(entry.patterns)}
${insightReadings(entry.readings)}
${
  sent
    ? html`<p>Sent lines:</p><pre>${(read.sentLines ?? []).join("\n")}</pre><p>Sent suggestion: ${text(read.sentSuggestion)}</p>${entry.healthSent === true ? html`<p class="muted">Sent with her health words, which go after 30 days.</p>` : null}${entry.feedbackSent !== null && entry.feedbackSent > 0 ? html`<p class="muted">${entry.feedbackSent} organiser${entry.feedbackSent === 1 ? "" : "s"} got their own feedback.</p>` : null}`
    : actionForm(
        data.family.id,
        "send_weekly_read",
        html`${hidden("weeklyReadId", read.id)}
<label>Lines (one per line, at most four)<textarea name="lines">${read.lines.join("\n")}</textarea></label>
${healthChoice(entry.healthLines)}
<label>Suggestion (empty removes it)<input name="suggestion" value="${text(read.suggestion) === DASH ? "" : read.suggestion}"></label>
${feedbackBoxes(entry.feedback)}`,
        "Send to organisers",
      )
}
</article>`;
  });
  return html`<section id="weekly-reads"><h2>Weekly reads</h2>
<p class="muted">She can read the sent lines, in her language, by asking what the family sees. She never sees the counts or the suggestion.</p>
${data.weeklyReads.length === 0 ? html`<p class="muted">None.</p>` : reads}</section>`;
}

function aiSection(data: FamilyPage): Html {
  const rows = data.aiCalls.map(
    (call) => html`<tr>
<td>${instant(call.at)}</td>
<td>${call.call}<br><span class="muted">${call.model} · ${call.promptVersion}</span></td>
<td>${flag(call.ok)}</td>
<td class="num">${call.tokensIn ?? DASH} / ${call.tokensOut ?? DASH}</td>
<td class="num">${call.latencyMs ?? DASH}</td>
<td>${json(call.output, 300)}</td>
</tr>`,
  );
  return html`<section id="ai"><h2>AI calls</h2>
${table(["At (UTC)", "Call", "Ok", "Tokens in / out", "ms", "Output"], rows)}</section>`;
}

function dangerSection(data: FamilyPage): Html {
  return html`<section id="delete"><h2>Delete this family</h2>
<p class="muted">Sets the deletion request. Ticks and reconciliation stop at once, queued messages are dropped, and retention removes everything within 24 hours.</p>
${
  data.family.deletedAt === null
    ? actionForm(
        data.family.id,
        "delete_family",
        html`<label>Type <code>delete</code> to confirm<input name="confirm" required></label>`,
        "Request deletion",
      )
    : html`<p>Deletion requested ${instant(data.family.deletedAt)}.</p>`
}</section>`;
}

/** The result of a form, shown at the top of the page the browser was redirected back to. */
export function noticeFor(result: string | null): Html | null {
  if (result === null || result === "") {
    return null;
  }
  const messages: Record<string, string> = {
    sent: "The weekly read was sent to the organisers.",
    already_sent: "That weekly read was already sent; nothing changed.",
    no_organiser:
      "No active organiser has a Telegram link, so nothing was sent, stored, or logged.",
    budget:
      "Each organiser already received a weekly read today, so nothing was sent, stored, or logged. Send it tomorrow.",
    nobody_to_tell:
      "Marked left. That was the last organiser who could be told anything: nobody in this family will hear if a light there goes quiet, and a quiet morning there will be told to you in your chat with the bot instead.",
    done: "Done.",
  };
  const message = messages[result];
  return message === undefined ? null : html`<p class="notice">${message}</p>`;
}

export function renderFamilyPage(data: FamilyPage, notice: Html | null): Response {
  const body = html`<h1>${data.family.name}</h1>
<p class="lede"><a href="${ADMIN_PATH}">All families</a> ·${data.family.region} · ${data.family.language} · ${data.family.country} · created ${instant(data.family.createdAt)}</p>
<p><a href="${familyHref(data.family.id)}/trial">Trial counts</a> · <a href="${familyHref(data.family.id)}/test-week">Test week checklist</a></p>
${notice}
${membersSection(data)}
${inviteSection(data)}
${consentsSection(data)}
${contactsSection(data)}
${awaySection(data)}
${answersSection(data)}
${weeklyReadsSection(data)}
${aiSection(data)}
${dangerSection(data)}`;
  return page(`${data.family.name} · Vela admin`, body);
}

/** A refusal or a failure: a heading and one sentence, never a stack trace. */
export function renderMessage(status: number, title: string, message: string): Response {
  return page(title, html`<h1>${title}</h1><p>${message}</p>`, status);
}
