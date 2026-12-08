/**
 * The founder's Care page (`/admin/care`, ADR-63): the needs Vela noticed that wait for a check,
 * each with her own words, the answer they came from, and the line her family would see; and the
 * numbers that say whether noticing helps or hurts. Approve (optionally with a corrected line and
 * item word) puts the need on the family's Today; Drop clears its words at once.
 *
 * Nothing here queries or decides: it renders what `@vela/services` returned, escaped.
 */
import { CARE_DROP_REASONS } from "@vela/contracts";
import type { AdminCare, CareNumbers, CareReviewItem } from "@vela/services";
import { ADMIN_PATH, familyHref } from "./admin-pages.ts";
import { type Html, html, page } from "./html.ts";

export const CARE_PATH = `${ADMIN_PATH}/care`;

const KIND_LABELS: Readonly<Record<string, string>> = {
  groceries: "Groceries",
  meal: "A meal",
  home_repair: "A repair at home",
  ride: "A ride",
  pickup: "A pickup",
  bill: "A bill",
};

const DROP_LABELS: Readonly<Record<string, string>> = {
  not_a_need: "Not a need",
  wrong_words: "Wrong words",
  too_sensitive: "Too sensitive",
  duplicate: "Already noticed",
};

const RESULTS: Readonly<Record<string, string>> = {
  approved: "Approved. The family sees it on Today now.",
  dropped: "Dropped. Its words are gone.",
  not_found: "That need was already checked, has expired, or the line was not allowed.",
};

function percent(value: number | null): string {
  return value === null ? "—" : `${Math.round(value * 100)}%`;
}

function day(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function reviewCard(item: CareReviewItem): Html {
  const path = `${CARE_PATH}/${encodeURIComponent(item.id)}`;
  return html`<article class="care-item">
<header><b>${KIND_LABELS[item.kind] ?? item.kind}</b> · ${item.aboutName} · <a href="${familyHref(item.familyId)}">${item.familyName}</a> <span class="muted">· noticed ${item.noticedAt.toISOString().replace(".000Z", "Z")}</span></header>
<blockquote>${item.quote}</blockquote>
<details><summary>Her whole answer</summary><p>${item.answerWords}</p></details>
<form class="action" method="post" action="${path}/approve">
<label>The line her family sees<input name="line" value="${item.line}" maxlength="120" required></label>
<label>Item word (for a shop search, optional)<input name="item" value="${item.item ?? ""}" maxlength="30"></label>
<button type="submit">Approve</button>
</form>
<form class="action" method="post" action="${path}/drop">
<label>Why<select name="reason">${CARE_DROP_REASONS.map((reason) => html`<option value="${reason}">${DROP_LABELS[reason] ?? reason}</option>`)}</select></label>
<button type="submit">Drop</button>
</form>
</article>`;
}

function numbersSection(numbers: CareNumbers): Html {
  const acted = Object.entries(numbers.actions)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([action, count]) => `${action} ${count}`)
    .join(" · ");
  return html`<section><h2>The numbers, last ${numbers.days} days</h2>
<table><tbody>
<tr><th>Parents who said yes</th><td class="num">${numbers.parents.length}</td><td class="muted">in ${numbers.familiesWithYes} families</td></tr>
<tr><th>Needs noticed</th><td class="num">${numbers.noticed}</td><td class="muted">${numbers.perFamilyMonth === null ? "—" : numbers.perFamilyMonth.toFixed(1)} per family a month</td></tr>
<tr><th>Dropped in review</th><td class="num">${percent(numbers.droppedShare)}</td><td class="muted">${numbers.reviewed.dropped} dropped · ${numbers.reviewed.approved} approved · ${numbers.reviewed.edited} approved after an edit</td></tr>
<tr><th>Taken care of</th><td class="num">${percent(numbers.actedShare)}</td><td class="muted">done or "I'll call", of needs the family saw${acted === "" ? "" : ` · ${acted}`}</td></tr>
<tr><th>"No need" from her</th><td class="num">${numbers.declinedByHer}</td><td></td></tr>
</tbody></table>
<h3>Does she answer less since her yes?</h3>
<p class="muted">Her answer rate in the 28 days before her yes, and since (up to 28 days). A drop over 25% is the signal to stop noticing for her and talk to the family.</p>
${
  numbers.parents.length === 0
    ? html`<p class="muted">Nobody has said yes yet.</p>`
    : html`<table><thead><tr><th>Parent</th><th>Yes on</th><th>Before</th><th>Since</th><th></th></tr></thead><tbody>${numbers.parents.map(
        (row) =>
          html`<tr><td>${row.name} · <a href="${familyHref(row.familyId)}">${row.familyName}</a></td><td>${day(row.yesAt)}</td><td class="num">${percent(row.before)}</td><td class="num">${percent(row.after)}</td><td>${row.stop ? html`<b class="stop">Stop: answers fell more than 25%</b>` : "OK"}</td></tr>`,
      )}</tbody></table>`
}
</section>`;
}

/** The page: the queue first (the work), then the numbers. */
export function renderCare(data: AdminCare, result: string | null): Response {
  const note = result === null ? undefined : RESULTS[result];
  const body = html`<p><a href="${ADMIN_PATH}">Back to the overview</a></p>
<h1>Care</h1>
<p class="lede">Everyday needs Vela noticed in a parent's own words, under her yes. Check each one before her family sees it: keep her words, never add a medicine, a price or a link. Her words here go 30 days after her answer.</p>
${note === undefined ? null : html`<p class="notice">${note}</p>`}
<h2>Waiting for you (${data.queue.length})</h2>
${data.queue.length === 0 ? html`<p class="muted">Nothing to check.</p>` : data.queue.map(reviewCard)}
${numbersSection(data.numbers)}`;
  return page("Care · Vela admin", body);
}
