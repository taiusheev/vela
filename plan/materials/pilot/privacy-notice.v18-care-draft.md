# Privacy notice v18 and consent script v9: Care (everyday needs) — DRAFT

Status: **draft, waiting for the founder's yes.** Goes with ADR-63 (`CARE`, on in development and staging only). Production stays off until the founder approves this wording and the families are told. The Chinese was written and checked by Claude; the native reader has not reviewed it yet.

What changes from v17:
1. One new line in "In short".
2. A new section, "Everyday needs", after "The photo box".
3. One new row in "How long we keep it".
4. One line in "Who sees it".
5. A new question in the person's chat (consent script v9): Vela asks before it notices anything.

Nothing else changes: no new service provider (OpenAI already reads answers), no new country, nothing kept longer than 30 days.

---

## English

### 1. In short (new bullet, after the photo box)

> - With a separate yes from the person the light is for, Vela can notice when they mention something they need, like rice running low or a ride to the market, and show it to their family so one of them takes care of it. Vela never orders or pays for anything. See "Everyday needs".

### 2. New section: Everyday needs

> ## Everyday needs
>
> **Only with their own yes.** Someone in the family can ask, in the app, whether Vela may notice the everyday needs of the person the light is for. Vela then asks that person in their own chat, at most once a week. Nothing is noticed unless they tap "Yes, that's fine", and only answers they give after that are read.
>
> **What Vela does.** When the person plainly says they need something, such as "the rice is almost gone", "the water heater broke" or "nobody can drive me to the market", Vela's AI picks out their own words and writes one short line for the family, like "Needs rice". Vela does not guess from hints. During the trial the founder checks each one before the family sees it, and can correct the line or drop it. Needs about their health (a medicine, a doctor) are noticed only if they also said yes to sharing health words, and never with the name of a medicine in the family's line.
>
> **What the family sees.** The family members who use the app see the need on their Today page with the person's own words, and can open a shop's own page on their phone (in Taiwan: PX Go 全聯, momo, foodpanda or LINE GO), call, or say a brother or sister will handle it. They order and pay in the shop; Vela never sees the order or any money, and earns nothing from any shop. When someone says it is done, Vela sends the person a short warm message in that family member's name, like "I heard you're running low on rice. It's on its way ❤️", never with a link or a price. The family sees who took care of what, never an amount.
>
> **Saying no.** Under that message the person can tap "No need": its words are removed at once and the family sees only that they said there was no need. They can say "stop noticing" at any time: Vela stops at once and removes every need not yet taken care of.
>
> **What Vela never does.** It never orders anything by itself, never asks anyone for money or holds money, never sends the person a link or a payment request, and never sells, orders or links to prescription medicine.
>
> **Who handles it.** OpenAI reads the answer for needs, in the United States, as it already does to understand answers (see "Who sees it"). The founder sees the person's words while checking a need, and each time is recorded in the family's access log.

### 3. How long we keep it (new row)

| Information | How long |
|---|---|
| Everyday needs Vela noticed: the person's words, the family's line and who took care of it | 30 days after the answer they came from, then deleted. Removed at once on "No need", when the founder drops one, or on "stop noticing" for every need not yet taken care of. Counts without words (how many were noticed, checked or taken care of) are kept like other usage events |

### 4. Who sees it (added to the family bullet)

> - **Everyday needs**, where the person said yes, are seen by the family members who use the app, never by anyone outside the family.

### 5. Consent script v9 — the question in their chat

Sent when a family member taps "Ask Mom first" in the app. Buttons: **Yes, that's fine** · **Not now**. The tap is recorded as `consent.care_noticing@1`, with the version, the time and the message they tapped.

> {Mom}, {Mia} would like Vela to notice when you mention something you need, like rice running low, something broken at home or a ride to the market, so your family can take care of it. Only your family sees it, and Vela never orders or pays for anything. Medicine is noticed only if you said yes to sharing health words. You can say "stop noticing" at any time. Is that all right?

After Yes: "Thank you. When you mention something you need, your family will hear about it. Say "stop noticing" at any time."
After Not now: "That's fine. Nothing is noticed."
After "stop noticing": "Done. Vela no longer notices what you need, and what was waiting is removed."

What the founder adds on a call, if there is one: it is their choice, a no changes nothing else, and the family will never be sent a bill or a link through Vela.

---

## 繁體中文

### 1. 重點摘要（新增一點，放在相片盒之後）

> - 在被點燈的人另外同意之後，Vela 可以在他們提到需要什麼的時候留意一下，像是米快沒了、要人載去市場，讓家人知道，由其中一位去處理。Vela 不會下單，也不會付錢。請見「日常需要」。

### 2. 新段落：日常需要

> ## 日常需要
>
> **一定要本人同意。** 家人可以在 app 裡請 Vela 問問看，能不能留意被點燈的人日常需要什麼。Vela 會在本人自己的聊天裡問，一週最多問一次。本人按下「好，可以」之前，什麼都不會留意，而且只會讀同意之後的回答。
>
> **Vela 會做什麼。** 當本人清楚說出需要什麼，例如「米快沒了」、「熱水器壞了」、「沒人載我去市場」，Vela 的 AI 會找出本人說的那句話，替家人寫一行簡短的說明，例如「需要買米」。Vela 不會從暗示去猜。試用期間，每一則都會先由創辦人確認，才讓家人看到；創辦人可以修改那一行或刪掉。跟身體有關的需要（藥、看醫生），只有在本人也同意分享健康相關的話時才會留意，而且家人看到的那一行不會寫出藥名。
>
> **家人看得到什麼。** 有用 app 的家人會在「今天」頁面看到這則需要和本人說的話，可以在自己的手機上打開商店的頁面（在台灣：全聯 PX Go、momo、foodpanda 或 LINE GO）、打電話，或說由兄弟姊妹處理。下單和付款都在商店裡完成；Vela 看不到訂單，也碰不到錢，不會從任何商店賺錢。家人說「辦好了」之後，Vela 會用那位家人的名字傳一則溫暖的短訊給本人，例如「聽說米快沒了，已經在路上了❤️」，不會附上連結或價錢。家人看得到誰處理了什麼，看不到金額。
>
> **說不用。** 本人可以在那則訊息下面按「不用了」：那則需要的內容會立刻刪除，家人只會看到本人說不用了。本人隨時可以說「不用再留意」：Vela 會立刻停止，還沒處理的需要也會全部刪掉。
>
> **Vela 絕對不會做的事。** 不會自己下單，不會向任何人要錢或保管錢，不會傳連結或付款要求給本人，也不會販賣、代訂或連結到處方藥。
>
> **由誰處理。** OpenAI 在美國讀回答、找出需要，跟它平常理解回答的方式一樣（請見「誰看得到」）。創辦人在確認需要時會看到本人說的話，每一次都會記錄在這個家庭的存取紀錄裡。

### 3. 保存多久（新增一列）

| 資料 | 保存多久 |
|---|---|
| Vela 留意到的日常需要：本人說的話、給家人的那一行、誰處理了 | 從那則回答起算 30 天後刪除。本人按「不用了」、創辦人刪掉，或本人說「不用再留意」時（所有還沒處理的需要），會立刻刪除。不含內容的次數統計（留意了幾則、確認了幾則、處理了幾則）和其他使用紀錄一樣保存 |

### 4. 誰看得到（加在家人那一點）

> - **日常需要**：在本人同意的情況下，只有有用 app 的家人看得到，家庭以外的人都看不到。

### 5. 同意說明 v9：在本人聊天裡的問題

家人在 app 裡按「先問問媽媽」時送出。按鈕：**好，可以** · **先不用**。按下的結果會記錄為 `consent.care_noticing@1`，包括版本、時間和按下的那則訊息。

> {媽媽}，{Mia}想請 Vela 在您提到需要什麼的時候留意一下，像是米快沒了、家裡東西壞了、要人載去市場，讓家人來幫您處理。只有家人看得到，Vela 不會幫您下單，也不會收錢。只有您同意分享健康相關的話，才會留意藥的事。您隨時可以說「不用再留意」。這樣可以嗎？

按「好，可以」之後：「謝謝您。您提到需要什麼，家人就會知道。隨時可以說「不用再留意」。」
按「先不用」之後：「好的，不會留意。」
說「不用再留意」之後：「好的，Vela 不會再留意您需要什麼，還沒處理的也都刪掉了。」

如果有通話，創辦人補充：這是您自己的選擇，說不也不會影響其他功能，Vela 也絕對不會傳帳單或連結給家人。

---

## Founder: what your yes covers

1. The wording above, in both languages, goes into privacy-notice.en.md / .zh-TW.md as v18 and consent-script as v9.
2. A release that turns `CARE` on in production (one line in `wrangler.jsonc` and its pinning test).
3. Before that release, a short message to each family that Care is coming and that nothing happens without Mom's own yes.
