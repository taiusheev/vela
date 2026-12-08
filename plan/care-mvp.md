# Care, first version: Vela notices what Mom needs, her child takes care of it with one tap

Status: built behind `CARE` (on in development and staging, off in production). Decision record: ADR-63. Notice: `plan/materials/pilot/privacy-notice.v18-care-draft.md` waits for the founder's yes.

## Why

The founder chose "AI-native care for Mom" as Vela's big direction (7–8 Dec 2026): Mom just talks, Vela notices what she needs, and her child takes care of it with one tap, so Mom feels her child is listening. Research (`reports/AI native care for Mom.md`, `reports/AI native care operations.md`) says: plainly stated needs in Mandarin are 85–95% extractable, hints far less; AI ordering inside shop accounts is unreliable and against the shops' terms, so **the child presses the last button in the shop's own app**; no commissions; Vela never holds money.

This first version answers one question cheaply: **do real families get at least two real needs a month that Vela gets right, and do children act on them?**

## What it does

1. **Mom says yes first.** An organiser taps "Ask Mom" on the Care card. Vela asks her once, in her chat (LINE or Telegram), in her language: may Vela notice when she mentions something she needs, so her family can take care of it? Two buttons: yes, or not now. Her yes is a consent row (`care_noticing`, text `consent.care_noticing@1`). Nothing is noticed without it, and nothing from answers before her yes.
2. **Noticing.** After an answer is understood, a separate AI call (`care_needs.v1`) reads her words and returns at most three **plainly stated** needs in six kinds: groceries, meals (too tired to cook), something broken at home, a ride, a pickup (a parcel, a refill at the pharmacy), a bill. Hints and guesses are not needs ("I didn't feel like cooking" is not "I need a meal"). Each need carries her exact words (code checks they are in her answer), a short line for the family, and an item word for a shop search.
3. **Health only with her health yes.** A medicine pickup counts only if she also said yes to health words (`consent.health_words@2`). Code drops any need that touches health without it. Never a medicine name, never a diagnosis. Flagged answers (pain, a fall) are not care needs: the flag path handles them.
4. **The founder checks first.** New needs wait on `/admin/care` (Approve, Edit and approve, Drop with a reason). This is how accuracy is measured. `CARE_REVIEW=off` would send them straight to the family later.
5. **The care card (Today).** "Mom mentioned: the rice is almost gone." Buttons:
   - **the shop for that kind** (Taiwan families): groceries → PX Go (全聯線上購) or momo (search prefilled with the item), meals → foodpanda, ride → LINE GO (幫人叫車 inside LINE). The shop opens on the child's phone; the child orders and pays there. Vela never orders and never sees money.
   - **Done, tell Mom** → Mom gets a warm line on her messenger in the child's name: "I heard the rice was running low. It's on its way ❤️ — Mia". No link, no price, no payment request, ever.
   - **I'll call her** · **A sibling will do it** (the card stays for the others, saying who passed it) · **Not needed**.
6. **Mom stays in control.** Under the warm line one button: "No need" (不用了) takes that need back: the family sees "Mom said no need" and her words are removed. She can say **"stop noticing"** (不用再留意) any time: her yes is withdrawn and every need not yet taken care of is deleted. Needs are shown only to her own family's members (never to her contacts, never outside the family).
7. **Family view.** Below the open needs: who took care of what this month ("Mia ordered it · Tue"). No amounts, no receipts.
8. **Numbers** (top of `/admin/care`, per family and total, from events that hold no words): needs noticed per family per month, % dropped in review, % the organiser acted on (shop, done, call or sibling vs not needed), and Mom's answer rate in the 28 days before her care yes vs since. A drop over 25% is shown in red: **the stop signal**.

## Hard rules (in code, tested)

- No commissions or referral fees: shop links are plain links with no affiliate or tracking parameters (`care-shops.test.ts`).
- Never prescription drugs: no pharmacy shop, pickup needs never get a shop button; medicine is a reminder/pickup only.
- Never family money, credits or payments: nothing in the data model holds an amount.
- Vela never orders and never sends Mom links or payment requests: the warm line is fixed copy plus her item word and the child's name (tested for no URL).
- Health needs only under her own health yes (tested).

## Data (guarding-family-data)

| What | Whose | Who sees it | Stored | Cleared |
|---|---|---|---|---|
| Her quote, the family line, the item word | Mom's words | the founder in review; her family's members after review | `care_needs`, sealed (ADR-38) | 30 days after her answer, as her words; at once on "No need", "stop noticing", leaving or deletion |
| Who acted and how | the organiser's action | her family | `care_needs` | with the need |
| Counts (kind, status) | nobody's words | the founder | `events` | as other events |

What the AI receives: the same answer words `understand` already gets, plus the ask, her address form and whether she gave the health yes. No family names beyond her address form, no phone numbers.

## Switches

- `CARE`: on in development and staging, off in production (pinned in `wrangler-config.test.ts`). Production waits for privacy-notice v18 and consent-script v9 to be approved, live, and the families told.
- `CARE_REVIEW`: on everywhere (pinned on in production).

## Not in this version

Ordering for the family, saved shop carts, staff doing tasks, reminders for needs, needs from photos, needs from hints, any country's shops but Taiwan's, push notifications for new needs (Today is enough while the founder reviews every one).

## Test thresholds (from research)

≥2 real needs per family per month · ≥80% correct (approved unedited ÷ reviewed) · ≥30% acted on by the child · ≤15 staff minutes per action · a Mom answer-rate drop over 25% stops the test.
