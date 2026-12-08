/**
 * English is the source catalog (spec §20): every other catalog translates these keys one for one,
 * and `MessageKey` is derived from this object, so a key exists only once it has English wording.
 *
 * Wording rules the tests enforce (spec §9, §14.4, §20): the kept-light member is named, never
 * referred to by a gendered pronoun, because the product never assumes gender; nothing says
 * "monitor", "check on", or "track", because elders refuse a product framed as surveillance.
 *
 * `consent.request`, `consent.yes`, and `consent.no` are what the founder reads aloud on the consent
 * call (plan/materials/pilot/consent-script.en.md, sections 2 and 6): change the script with them.
 * A tap records the text version of the message it answers (`consent.request@2`,
 * `consent.health_words@2`, in services' consent.ts) and a hash of the text as rendered, so a change
 * of wording here is also a new text version there. `consent.request` names who runs Vela and links
 * the notice in her language, so the message she taps holds what she agrees to (ADR-28).
 * `consent.health_words` is its own message with its own buttons, labelled `consent.yes` and
 * `consent.no`, because a consent to carry words that may be medical must be given separately
 * (ADR-27); it says a no changes nothing else, so saying no is a free choice.
 *
 * `consent.request_both` (`consent.request@3`, founder's decision of 22 Oct 2026) asks both in one
 * message, so one tap answers: the health words are still their own, separate choice, with a yes to
 * the light alone (`consent.light_only`) offered beside `consent.both` and `consent.no`, and the text
 * says keeping them private changes nothing else. Its buttons are named in its text and fit LINE's
 * 20-grapheme quick replies. `consent.request` and `consent.health_words` stay for messages sent
 * before it, whose buttons still work.
 *
 * `flag.notice_no_words` is the organisers' flag notice when she has not agreed to health words: her
 * name and nothing she said, no quote and no category, so it carries no health data and still gives
 * the organiser a reason to call.
 *
 * `group.notice_read` labels the button under `group.linked`; each adult who taps it is recorded as
 * having read the notice (flows §3.3).
 *
 * `onboarding.done` asks for a new group without the kept-light member (spec Appendix A): group
 * posts name the member in the third person, and only the family who received the privacy notice
 * may see the answers, so the family's existing chat is the wrong place for Vela. `group.linked`
 * ends with the privacy notice link for the same reason: everyone who will see the answers is in
 * that group.
 *
 * `onboarding.ask_nearby` tells the organiser to ask the contact themselves, and asks only for a name
 * and how the contact knows her: a contact's number is stored only with their yes, which the founder
 * records on the admin page (flows §3.17), and Vela never contacts anyone on its own (the privacy
 * notice says so), so a contact nobody in the family asks never appears in a note.
 * `onboarding.nearby_no_number` answers a setup reply that holds a phone number, which is not kept.
 *
 * `invite.for_her` is what the app hands the organiser to send her, in her language (spec A4): it names
 * the organiser, carries the link and the "say stop" line, and leaves everything else to the bot's own
 * `consent.request`, which she reads when she opens the link and which is what she agrees to.
 *
 * `organiser.invite_again` carries the link the founder's `create_invite` makes, after she said no
 * or never answered; like `onboarding.done`, it goes to the organiser, who sends it on.
 *
 * The weekly read is "weekly read", the name the English privacy notice and the spec give it.
 *
 * `weekly_read.*` are the organisers' weekly read around the lines the founder sends, rendered by
 * `renderWeeklyRead` in @vela/core: the counts come from numbers, never from the model, and only
 * organisers see them or the suggestion, because she is never shown missed days (spec §8, §13). A
 * count that decides between "day" and "days" has a plural key and a `_one` key for exactly one; a
 * language with one form repeats the plural wording under `_one`.
 *
 * `parent.family_sees_heading` and `parent.family_sees_empty` never say "this week": the command
 * returns her last seven answered days, which reach back further after a pause or a quiet spell.
 * `parent.family_sees_weekly_read` says the lines under it are *from* the read, not the read itself:
 * she gets the lines about her week alone, and the organiser agreement, privacy notice, and consent
 * script tell the family so, so a heading that called them the whole read would be untrue.
 *
 * `arrival.hello_question` follows Vela's question from the question bank on a morning nobody in the
 * family asked (spec §4.5), on the same line, as a short text reads: she tells Vela by voice, and
 * Vela passes it on. The question, not a person, asks. `group.answer_question` shows the family the
 * question her answer goes with.
 *
 * `ack.tap_*` thank her for a heart or "I'm fine" and ask, once, for a few words by voice (founder,
 * 27 Oct 2026: a tap alone tells the family nothing). `ack.tap_asker` names who asked, so the wish to
 * hear more is theirs; `ack.tap_question` is for Vela's own question and `ack.tap_hello` for the plain
 * hello.
 *
 * With the check-in on (ADR-54), her morning carries no buttons and ends, on her first mornings, with
 * `arrival.hint_words`. A morning still unanswered when the repeat is due gets `checkin.text` instead,
 * with `button.okay` and `button.not_okay`. "Not okay" tells her organisers at once
 * (`not_okay.notice`), the family's group sees `group.answer_not_okay`, and she is told who was told
 * (`ack.not_okay`; when no organiser could be told, `ack.not_okay_founder` with the founder told by
 * `admin.not_okay_nobody_told`, and `ack.not_okay_family`, which promises nothing, when nobody was). None of them
 * names a feeling or a cause: she said only that she is not okay.
 *
 * A family member's ask reaches her as a note from them: their words exactly, signed below with
 * `arrival.signed`, as a message from her child reads, never under a "From" header or with a bot's
 * instructions every day (first test, 15 Oct 2026). `arrival.greeting` has three wordings used in
 * turn by her local date. `arrival.hint` ends only her first mornings. Vela's own fallback is signed
 * by Vela, never in a family member's name, and does not open by telling her nobody wrote.
 *
 * `push.*` are notifications on an organiser's or a family member's phone (ADR-34). Their text
 * passes through Expo, Apple and Google and shows on a lock screen, so it carries names and times
 * only: never her words, an answer, a nearby contact, or anything about health. `push.quiet_notice`
 * ends with what the reader can do, and says "message", since a hello morning holds no ask.
 * `push.turn_prompt` leaves out tomorrow's suggestion on purpose: a suggestion may be drafted from
 * her answers, and her words never reach Apple or Google. The close of a quiet event on a phone
 * reads `quiet.resolved_answered` or `quiet.resolved_fine`, as on Telegram.
 *
 * `admin.*` messages go to the founder's Telegram chat with the bot, which sits outside
 * `admin_access_log` and outside retention (plan/materials/pilot/data-map.md, gap 15). They carry
 * the family name and a link to the admin page, where every read is logged, and never anything the
 * family wrote. `admin.line_quota` and `admin.line_quota_exhausted` are about no family: they link
 * to the overview, and the first carries two counts of Vela's own LINE messages this month
 * (05-line-flows.md §6), which say nothing about anyone.
 */
export const en = {
  "account_link.confirm":
    "Connect your family to this Vela account?\nAccount: {account}\nConnection reference: {reference}\n\nOnly tap Connect my family if you just opened this from your own signed-in Vela app and the account and reference match. Opening this chat alone does not connect anything.\n\nUsing another device? Your private fallback code is {code}. Do not share it.",
  "account_link.approve": "Connect my family",
  "account_link.refuse": "This wasn’t me",
  "account_link.approved":
    "Confirmed. Return to Vela on your iPhone to check your family and finish. No code to copy.",
  "account_link.cancelled": "Connection cancelled. Your family and this chat are unchanged.",
  "account_link.code":
    "Enter this code in Vela to connect this chat to the app: {code}\nKeep it private; it expires soon.",
  "account_link.unavailable":
    "This account link could not be opened. Finish setting up your family in this chat, then start a new link in Vela.",
  "pilot.activation_wait":
    "Your light is not on yet. Your family organiser's setup is not finished: the family needs to be approved, and the organiser needs to be able to receive messages. Please ask your organiser to finish setup, then try again.",
  "pilot.invitation_only":
    "Vela’s English trial is invitation-only. Contact the founder for access. Your Telegram ID: {telegram_id}.",
  "arrival.greeting": "Good morning, {address}.",
  "arrival.greeting_2": "Morning, {address}!",
  "arrival.greeting_3": "Hello {address}, good morning.",
  "arrival.late": "Sorry this is late.",
  "arrival.repeat": "No rush — here’s the message from this morning.",
  "arrival.readback_heading": "From your family:",
  "arrival.signed": "— {asker}",
  "arrival.signed_on_behalf": "— {asker}, for {child}",
  "arrival.sent_photo": "{asker} sent you a photo.",
  "arrival.sent_voice": "{asker} sent you a voice message.",
  "arrival.photo_gone":
    "{asker} wanted to show you a photo, but it is no longer available. How are you today?",
  "arrival.photo_choice": "Which one? Tap 1 or 2.",
  "arrival.vote": "Tap one.",
  "arrival.hello": "How are you this morning?",
  "arrival.hello_signature": "— Vela",
  "arrival.hello_signature_named": "— Vela, for {child}",
  "arrival.hello_question": "Send a voice message, and the family will hear it.",
  "arrival.hello_question_named": "Send a voice message, and {child} will hear it.",
  "photo_box.look": "A new photo from your family. What does it make you think of?",
  "photo_box.look_caption":
    "A new photo from your family: “{caption}”. What does it make you think of?",
  "photo_box.story": "An old photo from your family. What do you remember about it?",
  "photo_box.story_caption":
    "An old photo from your family: “{caption}”. What do you remember about that time?",
  "photo_box.choice": "Two new photos from your family. Which one do you like more?",
  "arrival.hint": "A voice message is the nicest reply. Busy? Tap ❤️.",
  "arrival.hint_named": "{child} loves hearing your voice. Busy? Just tap ❤️.",
  "arrival.hint_words": "Reply with a voice message, or write a few words.",
  "arrival.hint_words_named": "{child} would love a voice message, or a few words.",
  "checkin.text": "Hi {address}, just checking in. How are you today?",
  "checkin.text_named": "{address}, {child} wants to know how you are today.",
  "button.okay": "🙂 I'm okay",
  "button.not_okay": "Not okay, tell my family",
  "button.fine": "I'm fine",
  "button.heart": "❤️",
  "button.choice": "{n}",
  "ack.thanks": "Thank you, {address}. The family will hear it.",
  "ack.thanks_2": "Thank you, {address}. It's on its way to the family.",
  "ack.thanks_3": "Thank you, {address}. Your family will have it in a moment.",
  "ack.thanks_4": "Thank you, {address}. Passing it on to the family now.",
  "ack.thanks_named": "Thank you, {address}. {asker} will hear it.",
  "ack.thanks_named_2": "Thank you, {address}. It's on its way to {asker}.",
  "ack.thanks_named_3": "Thank you, {address}. {asker} will have it in a moment.",
  "ack.thanks_named_4": "Thank you, {address}. Passing it on to {asker} now.",
  "ack.story": "Thank you, {address}. Your story is kept in the family book.",
  "ack.not_okay":
    "Thank you for telling me, {address}. I've let {names} know right now. If it's an emergency, call for help directly.",
  "ack.not_okay_founder":
    "Thank you for telling me, {address}. I couldn't reach your family through Vela just now, so I've asked Vela's team to contact them. If it's an emergency, call for help directly.",
  "ack.not_okay_family":
    "Thank you for telling me, {address}. Please call your family. If it's an emergency, call for help directly.",
  "ack.tap_asker":
    "Thank you, {address} ❤️ {asker} would love to hear a bit more. When you have a minute, send a short voice message?",
  "ack.tap_question":
    "Thank you, {address} ❤️ When you have a minute, tell the family your answer in a short voice message. They'd love to hear it.",
  "ack.tap_hello":
    "Thank you, {address} ❤️ What are you up to today? Send the family a short voice message if you like.",
  "ack.tap_hello_named":
    "Thank you, {address} ❤️ What are you up to today? {child} would love a short voice message.",
  "book.dont_keep": "Don't keep this one",
  "book.dropped": "That's fine. This story is no longer in the family book.",
  "recipe.offer":
    "{address}, here is your recipe for {title}, as you told it:\n\n{card}\n\nShall we keep it in the family book?",
  "recipe.ingredients": "You need:",
  "recipe.steps": "How:",
  "recipe.remarks": "Your tips:",
  "recipe.keep": "Keep it",
  "recipe.not_this": "Not this one",
  "recipe.kept": "Kept. Your {title} is in the family book now.",
  "recipe.dropped": "That's fine. This recipe is not kept.",
  // Care (ADR-63, consent.care_noticing@1): her own yes before Vela notices anything; the words she
  // can say to stop are in `care_off` (core's commands). Buttons fit LINE's 20-grapheme replies.
  "care.ask":
    '{address}, {organiser} would like Vela to notice when you mention something you need, like rice running low, something broken at home or a ride to the market, so your family can take care of it. Only your family sees it, and Vela never orders or pays for anything. Medicine is noticed only if you said yes to sharing health words. You can say "stop noticing" at any time. Is that all right?',
  "care.yes": "Yes, that's fine",
  "care.not_now": "Not now",
  "care.yes_done":
    'Thank you. When you mention something you need, your family will hear about it. Say "stop noticing" at any time.',
  "care.no_done": "That's fine. Nothing is noticed.",
  "care.off_done": "Done. Vela no longer notices what you need, and what was waiting is removed.",
  "care.thanks.groceries": "I heard you're running low on {item}. It's on its way ❤️",
  "care.thanks.groceries_plain": "I heard you need a few things. They're on their way ❤️",
  "care.thanks.meal": "I heard cooking is hard right now. Food is on its way ❤️",
  "care.thanks.home_repair": "I heard something at home stopped working. I'm getting it fixed ❤️",
  "care.thanks.ride": "I heard you need a ride. I've booked one for you ❤️",
  "care.thanks.pickup": "I heard something is waiting to be picked up. I'm taking care of it ❤️",
  "care.thanks.bill": "I heard a bill is due. I'm taking care of it ❤️",
  "care.no_need": "No need",
  "care.no_need_done": "All right. Your family will see that you said there's no need.",
  "readback.replied": "{name}: {text}",
  "readback.voice": "{name} sent a voice message.",
  "readback.photo": "{name} sent a photo.",
  "readback.reactions": "{names} sent {emoji}",
  "consent.invalid_link":
    "This link is no longer valid. Please ask the person who sent it for a new one.",
  "consent.already_linked": "This account is already connected to another family on Vela.",
  "consent.request":
    "{organiser} would like to keep a light on for you. Every morning someone in the family will ask you something, and when you answer, they will know you are fine. If a morning goes unanswered, {organiser} will get a quiet note so they can call. You can say stop at any time. Vela is run by Timur Aiusheev. How your information is used: {notice}",
  "consent.health_words":
    "One more question. If you mention your health, for example a fall or pain, may Vela pass your words on to {organiser} so they can call you, and say in the Sunday read which of them came up more than once? Vela works the same if you say no.",
  "consent.request_both":
    "{organiser} would like to keep a light on for you. Every morning someone in the family will ask you something, and when you answer, they will know you are fine. If a morning goes unanswered, {organiser} will get a quiet note so they can call. You can say stop at any time.\n\nYour health words are a separate choice. If you mention your health, for example a fall or pain, Vela can pass your words on to {organiser} so they can call you, and say in the Sunday read which of them came up more than once. Vela works the same if you keep them private.\n\nTap “Yes to both”, “Yes, health private” to keep your health words to yourself, or “No, thank you”. Vela is run by Timur Aiusheev. How your information is used: {notice}",
  "consent.both": "Yes to both",
  "consent.light_only": "Yes, health private",
  "memory.told":
    "{organiser} kept one of your answers as a memory, so it won't be deleted after 30 days. Your family can keep the answers they want to remember. To stop this and remove what was kept, write “memories off”.",
  "memory.off_done":
    "Done. Your answers will no longer be kept as memories, and what was kept is removed. Your ordinary chats stay the same. To let your family keep answers again, write “memories on”.",
  "memory.on_done":
    "Done. Your family can keep your answers as memories again. To stop, write “memories off”.",
  "memory.gone":
    "You don't need to do anything here. Your family keeps memories in their app. To stop it, write “memories off”.",
  "consent.yes": "Yes, that's fine",
  "consent.no": "No, thank you",
  "consent.accepted":
    "Thank you. {organiser} will be so glad. Your first morning message arrives tomorrow at {time}.",
  "consent.accepted_first":
    "Thank you. {organiser} will be so glad. {organiser} has a first message for you, coming now. After that, a message arrives every morning at {time}, starting tomorrow.",
  "consent.declined": "That's fine. Nothing will arrive.",
  "organiser.consent_given": "{name} said yes. The first morning arrives tomorrow at {time}.",
  "organiser.consent_given_first":
    "{name} said yes, and your first message is on its way to {name} now. The mornings start tomorrow at {time}.",
  "organiser.consent_declined": "{name} said no for now. Nothing will be sent.",
  "invite.for_her":
    "Hello {name}, it is {organiser}. I would like to keep a light on for you: one small question from the family each morning. Open this to hear about it, and say yes if you would like it: {link} You can say stop at any time.",
  "organiser.invite_again":
    "Here is a new invite. Send this link to {name}: {link} It works for 7 days.",
  "organiser.invite_again_line":
    "Here is a new invite. Send {name} the link for the app they use. LINE: {line_link} Telegram: {link} Either works for 7 days.",
  "parent.stopped": "Everything is paused. Say start whenever you would like it back.",
  "parent.started": "Welcome back. Your next morning arrives at {time}.",
  "organiser.stopped": "{name} asked to pause. Nothing is wrong with the app.",
  "parent.family_sees_heading": "What the family saw from your latest answers:",
  "parent.family_sees_empty":
    "Nothing yet. When you answer a morning message, the family will see it.",
  "parent.family_sees_weekly_read": "From the latest weekly read sent to the family:",
  "group.linked":
    "Hello, family. I'm Vela. Each evening I will say whose turn it is to ask {name} something for the morning. How Vela handles your messages: {notice}",
  "group.notice_read": "I've read it",
  "group.not_linked": "Only the family organiser can connect Vela to a group.",
  "group.turn_prompt":
    "Tomorrow is {holder}'s turn with {name}. Reply to this message with a question, a photo, or a voice note.",
  "group.turn_prompt_open":
    "Tomorrow, anyone can ask {name} something. Reply to this message with a question, a photo, or a voice note.",
  "group.turn_prompt_line":
    "Tomorrow is {holder}'s turn with {name}. Press and hold this message, tap Reply, and write a question.",
  "group.turn_prompt_open_line":
    "Tomorrow, anyone can ask {name} something. Press and hold this message, tap Reply, and write a question.",
  "group.turn_prompt_idea": "If you'd like an idea: “{idea}”",
  "group.turn_prompt_reply_first":
    "{name} answered this morning and nobody has replied yet. A reply to that answer is the first thing {name} gets tomorrow morning.",
  "group.ask_confirmed": "Into {name}'s morning.",
  "group.ask_queued": "Tomorrow already has {asker}'s ask. This one is saved for another morning.",
  "group.ask_from_app": "{asker} asked {name} something for tomorrow morning.",
  "group.answer_light": "☀️ {name} answered {asker} · {time}",
  "group.answer_hello": "☀️ {name} is fine · {time}",
  "group.answer_not_okay": "⚠️ {name} isn't feeling okay · {time}",
  "group.answer_question": "☀️ {name} answered today's question from Vela · {time}\n“{question}”",
  "group.answer_question_tap":
    "Vela asked: “{question}” Reply here to ask it yourself: a reply is the first thing {name} gets tomorrow morning.",
  "group.answer_chip": "{name} chose: {choice}",
  "group.answer_pick": "{name} picked photo {n}.",
  "group.answer_vote": "{name} voted: {choice}",
  "group.answer_text": "{name}: {text}",
  "group.answer_transcript": "{name} (voice): {text}",
  "quiet.notice":
    "It's been quiet at {name}'s today. The morning message went out at {sent}; {name} usually answers by {usual}. Nothing worrying is known.",
  "quiet.notice_no_usual":
    "It's been quiet at {name}'s today. The morning message went out at {sent}. Nothing worrying is known.",
  "quiet.nearby": "Nearby: {contacts}",
  "quiet.next_step": "If you can, give {name} a call.",
  "quiet.next_step_nearby":
    "If you can, give {name} a call. If {name} doesn't pick up, someone nearby could look in.",
  "quiet.fine_button": "{name} is fine, I know why",
  "quiet.wait_button": "Wait 2 hours",
  "quiet.waiting": "I'll look again at {time}.",
  "quiet.resolved_answered": "{name} answered at {time}. Everything is lit again.",
  "quiet.resolved_fine": "{organiser} says {name} is fine.",
  "quiet.resolved_away": "{organiser} says {name} is away.",
  "delivery.failed": "We couldn't reach {name} on {channel} today. Nothing else is known.",
  "flag.notice": '{name} said something you may want to hear: "{quote}"',
  "not_okay.notice":
    '⚠️ {name} tapped "Not okay" at {time}, on Vela\'s check-in. Please call {name} as soon as you can.',
  "flag.notice_no_words": "{name} said something today that may be worth a call.",
  "push.not_okay": "{name} asked for the family on Vela. Please call {name} now.",
  "push.quiet_notice":
    "It's been quiet at {name}'s today. The morning's message arrived at {sent}. Open Vela to call or wait.",
  "push.answer_receipt": "{name} answered you.",
  "push.turn_prompt": "Tomorrow morning is yours: ask {name} something.",
  "push.weekly_read": "{name}'s weekly read is here.",
  "away.confirmed": "Until {date}, then. Have a lovely time.",
  "away.confirmed_open": "Understood. Have a lovely time.",
  "weekly_read.answered": "{name} answered {answered} of {days} days.",
  "weekly_read.answered_one": "{name} answered {answered} of {days} day.",
  "weekly_read.hello_mornings":
    "On {mornings} mornings nobody in the family asked, so Vela sent {name} a hello.",
  "weekly_read.hello_mornings_one":
    "On {mornings} morning nobody in the family asked, so Vela sent {name} a hello.",
  "weekly_read.nobody_asked": "Nobody in the family asked {name} anything this week.",
  "weekly_read.suggestion": "Something to ask next week: {suggestion}",
  "weekly_read.no_reply":
    "{count} of {name}'s {answered} answers got no reply or reaction from the family.",
  "weekly_read.asks_by": "Asks this week: {askers}.",
  "weekly_read.no_reply_day":
    "{name}'s answer on {weekday} got no reply or reaction from the family.",
  "weekly_read.no_reply_days":
    "{name}'s answers on {weekdays} got no reply or reaction from the family.",
  "weekly_read.asks_by_item": "{name} {asks}",
  "weekly_read.asks_none": "No ask from {names} this week.",
  "weekly_read.health_days": "{name} mentioned “{words}” on {weekdays}.",
  "weekly_read.health_more": "{name} mentioned “{words}” more than once this week.",
  "weekly_read.list_separator": ", ",
  "weekly_read.list_and": " and ",
  "weekly_read.after_second": "On {weekdays}, {name} answered only after the second message.",
  "weekly_read.after_second_usual":
    "On {weekdays}, {name} answered only after the second message; usually about {usual} a week.",
  "weekly_read.quiet_weekday": "{weekday} mornings have stayed quiet {weeks} weeks in a row.",
  "weekly_read.feedback_heading": "Just for you, {name}, about your own messages this week:",
  "weekday.0": "Sunday",
  "weekday.1": "Monday",
  "weekday.2": "Tuesday",
  "weekday.3": "Wednesday",
  "weekday.4": "Thursday",
  "weekday.5": "Friday",
  "weekday.6": "Saturday",
  "help.private": "Hello. To set up Vela for your family, send /start.",
  "help.followed":
    "Hello, I'm Vela. If someone in your family sent you an invitation, open it now. To set up Vela for your own family, send /start.",
  "nearby.request":
    "{organiser} would like to ask you to look in on {name} if they cannot reach them.\n\nYou only hear from Vela when {organiser} asks. If you agree, Vela keeps your name and Telegram account until either of you removes it.\n\nYou can say no, or send stop any time.\n\nPilot run by Timur Aiusheev · Privacy: {notice}",
  "nearby.request_line":
    "{organiser} would like to ask you to look in on {name} if they cannot reach them.\n\nYou only hear from Vela when {organiser} asks. If you agree, Vela keeps your name and LINE account until either of you removes it.\n\nYou can say no, or send stop any time.\n\nPilot run by Timur Aiusheev · Privacy: {notice}",
  "nearby.request_auto":
    "{organiser} would like to ask you to look in on {name} if they cannot reach them.\n\nVela writes to you only on a morning {name} hasn't answered: when {organiser} asks, or when nobody in the family has answered Vela's notice for two hours. If you agree, Vela keeps your name and Telegram account until either of you removes it.\n\nYou can say no, or send stop any time.\n\nPilot run by Timur Aiusheev · Privacy: {notice}",
  "nearby.request_auto_line":
    "{organiser} would like to ask you to look in on {name} if they cannot reach them.\n\nVela writes to you only on a morning {name} hasn't answered: when {organiser} asks, or when nobody in the family has answered Vela's notice for two hours. If you agree, Vela keeps your name and LINE account until either of you removes it.\n\nYou can say no, or send stop any time.\n\nPilot run by Timur Aiusheev · Privacy: {notice}",
  "nearby.yes": "Yes, I'm happy to",
  "nearby.no": "No, thank you",
  "nearby.accepted":
    "Thank you. Vela will write to you only if {organiser} asks you to look in on {name}. Send stop at any time to be removed.",
  "nearby.accepted_auto":
    "Thank you. Vela will write to you only on a morning {name} hasn't answered, when {organiser} asks or nobody in the family answers. Send stop at any time to be removed.",
  "nearby.declined": "That's fine. Your details have been deleted, and nobody will ask again.",
  "nearby.already_listed": "You are already listed near {name}. Nothing has changed.",
  "nearby.ask":
    "{organiser} asks: could you look in on {name} today? {name} hasn't answered this morning.",
  "nearby.ask_auto":
    "{name} hasn't answered this morning, and the family hasn't been reached yet. Could you look in on {name} today?",
  "nearby.ask_yes": "I'll look in",
  "nearby.ask_no": "Can't today",
  "nearby.thanks_yes": "Thank you. {organiser} knows you'll look in.",
  "nearby.thanks_no": "Thank you for letting {organiser} know. That's completely fine.",
  "nearby.stand_down": "{name} has answered now, so there is no need to look in. Thank you.",
  "nearby.removed": "You have been removed. Vela will not write to you again.",
  "nearby.help":
    "Vela writes to you only when a family that listed you asks you to look in. Send stop to be removed.",
  "organiser.nearby_yes":
    "{contact} said yes. On a quiet morning you can now ask {contact} to look in on {name}.",
  "organiser.nearby_no": "{contact} said no, so {contact} is no longer listed near {name}.",
  "organiser.nearby_auto_asked":
    "Nobody had answered the notice, so Vela asked {contacts} to look in on {name}. You'll hear their answer here.",
  "organiser.look_in_yes": "{contact} will look in on {name}.",
  "organiser.look_in_no": "{contact} can't today.",
  "onboarding.welcome":
    "Hello, I'm Vela. Let's set up a light for someone in your family. It takes two minutes.",
  "onboarding.ask_name": "What do you call them? For example: Mom, Grandma, Dad.",
  "onboarding.ask_address": "How should I greet them each morning? For example: Mrs Chen, Mom.",
  "onboarding.ask_language": "Which language should their messages be in?",
  "onboarding.ask_country": "Which country do they live in?",
  "onboarding.country_tw": "Taiwan",
  "onboarding.country_vn": "Vietnam",
  "onboarding.country_us": "United States",
  "onboarding.country_gb": "United Kingdom",
  "onboarding.country_ca": "Canada",
  "onboarding.country_au": "Australia",
  "onboarding.country_sg": "Singapore",
  "onboarding.country_jp": "Japan",
  "onboarding.country_de": "Germany",
  "onboarding.country_in": "India",
  "onboarding.country_other": "Other",
  "onboarding.ask_zone": "Which time zone?",
  "onboarding.ask_zone_other":
    "Which time zone do they live in? Type its name, like Asia/Seoul or Europe/Paris.",
  "onboarding.invalid_zone": "Please send a time zone name like Asia/Seoul or Europe/Paris.",
  "onboarding.ask_wake": "When do they usually wake up? Tap one or type a time like 07:30.",
  "onboarding.ask_nearby":
    "Who lives nearby and could look in if needed? Send a name and, if you like, how they know each other, for example: Anna, neighbour. Or tap Skip. Please ask them yourself first. Only their name goes here: their number is added after they say yes.",
  "onboarding.nearby_no_number":
    "Please send only a name and, if you like, how they know each other, for example: Anna, neighbour. Their number is added after they say yes.",
  "onboarding.skip": "Skip",
  "onboarding.invalid_time": "Please send a time like 07:30.",
  "onboarding.done":
    "All set. Send this link to {name}: {link} Then start a new group for the family, without {name}, and add me to it, so the family can take turns asking.",
  "onboarding.done_wait":
    "All set. This is {name}'s link, but please keep it for now: {link} I'll write here as soon as the Vela team has confirmed your family, usually within a day. Then call {name} and send the link. If others in the family would like to ask too, start a new group without {name} and add me to it.",
  "organiser.family_approved":
    "Your family is confirmed. You can now call {name} and send the link you got at the end of setup. {name}'s first morning comes the day after the yes.",
  "admin.weekly_read_draft": "Weekly read draft for {family} is ready: {link}",
  "admin.weekly_read_sent": "Weekly read for {family} was sent to the family: {link}",
  "admin.flag": "Flag in {family}. Open: {link}",
  "admin.quiet_reminder":
    "Nobody has acted on {name}'s quiet notice in {family} for 2 hours. It went to the organisers again. Open: {link}",
  "admin.not_okay": '"Not okay" tapped in {family}. Open: {link}',
  "admin.not_okay_nobody_told":
    'URGENT: "Not okay" tapped in {family}, and no organiser could be told. Please contact the family now. Open: {link}',
  "admin.understand_failed": "Could not read an answer in {family} after three tries. Open: {link}",
  "admin.family_waiting":
    "{name} in {family} tapped yes, but the light cannot start yet: approve the family on the trial roster, and check the organiser has had a message from Vela. Then ask {name} to tap yes again. Open: {link}",
  "admin.member_left_group": "{name} left the family group in {family}. Nothing changed for them.",
  "admin.organisers_unreachable":
    "{name} can no longer be told anything in {family}, and no other organiser can: nobody will hear if a light there goes quiet. Open: {link}",
  "admin.quiet_nobody_told":
    "It's been quiet at {name}'s today in {family}, and no organiser can be told. Open: {link}",
  "admin.line_quota": "LINE has used {used} of this month's {limit} messages. Open: {link}",
  "admin.line_quota_exhausted":
    "LINE has used all of this month's messages: mornings and notices on LINE fail until the plan changes or the month ends, and only replies still go out. Open: {link}",
  "admin.quiet_notice_unheard":
    "It's been quiet at {name}'s today in {family}, and the notice to an organiser's phone did not arrive. Open: {link}",
  "admin.push_misconfigured":
    "Push to phones is failing: Vela's push credentials were refused, and no notice reaches a phone until they are fixed. Open: {link}",
  "admin.ops_arrival_failed":
    "{count} morning arrivals could not be delivered since {since} UTC ({environment}). Open: {link}",
  "admin.ops_dropped":
    "{count} messages were dropped before sending since {since} UTC ({environment}). Open: {link}",
  "admin.ops_scheduler_missed":
    "The scheduler missed {count} runs since {since} UTC ({environment}): mornings may be late. Open: {link}",
  "admin.ops_dead_letter":
    "{count} queue jobs failed every retry since {since} UTC ({environment}) and were kept as dead letters. Look at them on the overview and replay if needed. Open: {link}",
  "admin.ops_ai_failing":
    "AI calls are failing: {failed} of {total} in the last hour ({environment}). Answers still light the light. Open: {link}",
  "admin.ops_peer_down":
    "Vela {peer} has not answered its health check since {since} UTC (last answer: {seen}). Its mornings and quiet notices may not be going out. Check: {link}",
  "admin.ops_peer_back":
    "Vela {peer} answers its health check again (down since {since} UTC, about {minutes} min). Look on its admin page for mornings that were late or missed. Check: {link}",
  "admin.ops_digest":
    "Vela {environment}, last 24 hours: {delivered} mornings delivered, {failed} failed; {answers} answers, {replies} replies, {readbacks} read-backs; {quiet} quiet notices, {resolved} resolved; {flags} flags, {stops} stops; AI {ai_calls} calls, {ai_failed} failed, US${ai_cost}; {dropped} dropped sends, {missed} missed scheduler runs. Open: {link}",
} satisfies Record<string, string>;
