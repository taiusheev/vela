/**
 * Her plain-word commands (spec §9, flows §3.13): stop pauses everything and clears her scheduler,
 * start brings it back, and "what does the family see" shows her what her answers became, in her
 * language: the summaries of her last seven answered days and the lines of the latest sent weekly
 * read, never its counts or its suggestion (spec §8: she is never shown missed days).
 *
 * The router has already matched the words (`parseParentCommand`); this module checks the gate of
 * §3.9 again, so a command before consent or after the end changes nothing.
 */
import type { InboundEvent, Lang, LocalDate } from "@vela/contracts";
import { t } from "@vela/copy";
import {
  localDateOf,
  outboundKey,
  type ParentCommand,
  renderWeeklyRead,
  type WeeklyReadStats,
} from "@vela/core";
import {
  answers,
  bookEntries,
  consents,
  exchanges,
  type Family,
  keepSuggestions,
  type Member,
  members,
  memoryCandidates,
  memoryKeeps,
  memoryPermissionPresentations,
  memoryStories,
  translations,
  type VelaTransaction,
  weeklyReads,
} from "@vela/db";
import { and, desc, eq, inArray, isNotNull, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { canAnswer } from "./answers.ts";
import { removeEntry } from "./book.ts";
import { careOff } from "./care.ts";
import { withdrawHealthWords } from "./consent.ts";
import type { Deps } from "./deps.ts";
import { recordEvent } from "./events.ts";
import { fitMessageText, formatAwayDate } from "./format.ts";
import { enqueueOutbound } from "./gateway.ts";
import { morningTimeOn } from "./morning-time.ts";
import { pilotCanActivate } from "./pilot-admission.ts";
import { summariesForHer } from "./pipeline.ts";
import { activeOrganisersWithLinks, familyById, MESSENGER, markWakeDue } from "./repo.ts";
import { type TickMember, tickMember } from "./tick.ts";
import { weeklyHealthMentions } from "./weekly-health.ts";

/** The pilot's organisers are reached on Telegram (flows §3.13). */
/** Organisers are reached on their own messenger (05-line-flows §5.11). */
const ORGANISER_CHANNEL = MESSENGER;

/** "The summaries of her last seven answered days" (flows §3.13). */
const SUMMARY_DAYS = 7;

/** The counts in `weekly_reads.stats`, read loosely: her copy never shows them (flows §3.13). */
const Stats = z
  .object({
    counted_days: z.number().int().optional(),
    answered_days: z.number().int().optional(),
    hello_mornings: z.number().int().optional(),
    family_asks: z.number().int().optional(),
    health_sent: z.boolean().optional(),
  })
  .loose();

/** Her reply, keyed by the inbound event, so a redelivered command answers once. */
async function reply(
  deps: Deps,
  db: VelaTransaction | Deps["db"],
  member: Member,
  event: InboundEvent,
  suffix: string,
  text: string,
): Promise<void> {
  await enqueueOutbound(deps, db, {
    kind: "system",
    idempotencyKey: outboundKey("system", {
      conversationId: event.conversation.externalId,
      suffix: `${suffix}:${event.eventId}`,
    }),
    memberId: member.id,
    channel: event.channel,
    conversationId: event.conversation.externalId,
    lang: member.language,
    text,
  });
}

/**
 * Stop (flows §3.13): she is paused, her health-words yes is withdrawn (L1), and her scheduler is
 * cleared, in one transaction under her row lock; the organisers hear it without judgement. The
 * light consent itself stands, because a stop is a pause she ends by saying start, which gives the
 * health-words yes back only through the founder. A stop while already paused only repeats her
 * reply, so the event and the organisers' note are recorded once.
 */
async function stop(deps: Deps, member: Member, event: InboundEvent, now: Date): Promise<void> {
  await deps.db.transaction(async (tx) => {
    const [locked] = await tx.select().from(members).where(eq(members.id, member.id)).for("update");
    if (locked === undefined) {
      return;
    }
    await reply(deps, tx, locked, event, "stopped", t(locked.language, "parent.stopped"));
    if (locked.status !== "active") {
      return;
    }
    await tx
      .update(members)
      .set({ status: "paused", nextWakeAt: null })
      .where(eq(members.id, locked.id));
    const healthWordsWithdrawn = await withdrawHealthWords(tx, locked.id, now);
    const organisers = await activeOrganisersWithLinks(tx, locked.familyId, ORGANISER_CHANNEL);
    for (const organiser of organisers) {
      const lang = organiser.member.language;
      await enqueueOutbound(deps, tx, {
        kind: "system",
        idempotencyKey: outboundKey("system", {
          conversationId: organiser.link.externalId,
          suffix: `stopped:${event.eventId}`,
        }),
        memberId: organiser.member.id,
        channel: organiser.link.channel,
        conversationId: organiser.link.externalId,
        lang,
        text: t(lang, "organiser.stopped", { name: locked.displayName }),
      });
    }
    await recordEvent(
      tx,
      {
        name: "stop_said",
        familyId: locked.familyId,
        memberId: locked.id,
        surface: event.channel,
        props: { health_words_withdrawn: healthWordsWithdrawn },
      },
      now,
    );
  });
  // Paused means nothing is due: the alarm and everything the object stores go (flows §3.15).
  await deps.scheduler.wakeAt(member.id, null);
}

/** The later of two local dates; a null start date holds nothing back. */
function laterOf(a: LocalDate | null, b: LocalDate): LocalDate {
  return a !== null && a > b ? a : b;
}

/**
 * Start (flows §3.13), only when she paused: active again, with arrivals from today at the earliest
 * so a morning already past is not sent late at night, then her schedule is ticked. True when she
 * was paused, so a repeated start changes nothing more. The schedule reads the `start_said` event
 * written here with her status as the instant she resumed: a morning delivered before it, such as
 * today's when she stopped after it, gets no repeat and no quiet, which a start date cannot hold
 * back on the day it names.
 */
async function start(deps: Deps, member: Member, event: InboundEvent, now: Date): Promise<boolean> {
  return deps.db.transaction(async (tx) => {
    const [locked] = await tx.select().from(members).where(eq(members.id, member.id)).for("update");
    if (locked === undefined || locked.status !== "paused") {
      return false;
    }
    if (!(await pilotCanActivate(tx, deps.config.pilotAdmission, locked.familyId, locked.id))) {
      await reply(deps, tx, locked, event, "pilot_wait", t("en", "pilot.activation_wait"));
      return false;
    }
    const today = localDateOf(now, locked.tz);
    await tx
      .update(members)
      .set({ status: "active", lightStartsOn: laterOf(locked.lightStartsOn, today) })
      .where(eq(members.id, locked.id));
    await markWakeDue(tx, locked.id, now);
    await reply(
      deps,
      tx,
      locked,
      event,
      "started",
      t(locked.language, "parent.started", {
        time: morningTimeOn(locked, localDateOf(now, locked.tz)),
      }),
    );
    await recordEvent(
      tx,
      {
        name: "start_said",
        familyId: locked.familyId,
        memberId: locked.id,
        surface: event.channel,
      },
      now,
    );
    return true;
  });
}

interface DaySummary {
  date: LocalDate;
  summary: string;
}

/**
 * The summary of each of her last seven answered days, newest first, in her language: the latest
 * summarised answer of each exchange she answered. The model writes summaries in the family's
 * language, so when hers differs each is read from its translation for her, and as stored when
 * there is none. A day whose answer is not understood yet has nothing to show.
 */
async function recentSummaries(deps: Deps, member: Member, family: Family): Promise<DaySummary[]> {
  const days = await deps.db
    .select({
      id: exchanges.id,
      scheduledFor: exchanges.scheduledFor,
      answeredAt: exchanges.answeredAt,
    })
    .from(exchanges)
    .where(
      and(
        eq(exchanges.recipientId, member.id),
        isNotNull(exchanges.answeredAt),
        ne(exchanges.state, "withdrawn"),
      ),
    )
    .orderBy(desc(exchanges.answeredAt), desc(exchanges.id))
    .limit(SUMMARY_DAYS);
  if (days.length === 0) {
    return [];
  }
  const rows = await deps.db
    .select({ id: answers.id, exchangeId: answers.exchangeId, summary: answers.summary })
    .from(answers)
    .where(
      and(
        inArray(
          answers.exchangeId,
          days.map((day) => day.id),
        ),
        isNotNull(answers.summary),
      ),
    )
    .orderBy(desc(answers.receivedAt), desc(answers.id));
  const latest = new Map<string, { id: string; summary: string }>();
  for (const row of rows) {
    if (row.summary !== null && !latest.has(row.exchangeId)) {
      latest.set(row.exchangeId, { id: row.id, summary: row.summary });
    }
  }
  const translated =
    family.language === member.language
      ? new Map<string, string>()
      : await summariesForHer(
          deps.db,
          [...latest.values()].map((answer) => answer.id),
          member.language,
        );
  const summaries = new Map<string, string>();
  for (const [exchangeId, answer] of latest) {
    summaries.set(exchangeId, translated.get(answer.id) ?? answer.summary);
  }
  return days.flatMap((day) => {
    const summary = summaries.get(day.id);
    if (summary === undefined || day.answeredAt === null) {
      return [];
    }
    return [{ date: day.scheduledFor ?? localDateOf(day.answeredAt, member.tz), summary }];
  });
}

/** `9月21日（星期日）：…` in Traditional Chinese, `Sunday 21 September: …` otherwise. */
function dayLine(lang: Lang, day: DaySummary): string {
  const separator = lang === "zh-TW" ? "：" : ": ";
  return `${formatAwayDate(day.date, lang)}${separator}${day.summary}`;
}

/**
 * The lines of the most recent sent weekly read, as she may read them (flows §3.13): its
 * `translations` row in her language when one was written, else the lines as sent; rendered for
 * her audience, which is the lines alone. Null when no read was sent or the read has no lines.
 */
async function latestWeeklyReadLines(deps: Deps, member: Member): Promise<string | null> {
  const [read] = await deps.db
    .select()
    .from(weeklyReads)
    .where(and(eq(weeklyReads.memberId, member.id), isNotNull(weeklyReads.sentAt)))
    .orderBy(desc(weeklyReads.sentAt), desc(weeklyReads.id))
    .limit(1);
  if (read === undefined || read.sentLines === null) {
    return null;
  }
  const parsed = Stats.safeParse(read.stats);
  // Her health words as the family got them, while her yes and the words themselves still stand.
  const health =
    parsed.success && parsed.data.health_sent === true
      ? await weeklyHealthMentions(deps.db, member, read.weekStart, deps.clock.now())
      : [];
  const [translation] = await deps.db
    .select({ text: translations.text })
    .from(translations)
    .where(
      and(
        eq(translations.objectType, "weekly_read"),
        eq(translations.objectId, read.id),
        eq(translations.lang, member.language),
      ),
    )
    .limit(1);
  const lines = translation === undefined ? read.sentLines : translation.text.split("\n");
  const stats: WeeklyReadStats = {
    countedDays: parsed.success ? (parsed.data.counted_days ?? 0) : 0,
    answeredDays: parsed.success ? (parsed.data.answered_days ?? 0) : 0,
    helloMornings: parsed.success ? (parsed.data.hello_mornings ?? 0) : 0,
    familyAsks: parsed.success ? (parsed.data.family_asks ?? 0) : 0,
  };
  return renderWeeklyRead({
    lang: member.language,
    name: member.displayName,
    stats,
    lines,
    suggestion: read.sentSuggestion ?? "",
    health,
    audience: "kept_light_member",
  });
}

/** What the family sees (flows §3.13), as one message in her language. */
async function whatFamilySees(
  deps: Deps,
  member: Member,
  family: Family,
  event: InboundEvent,
): Promise<void> {
  const lang = member.language;
  const summaries = await recentSummaries(deps, member, family);
  const paragraphs: string[] = [];
  if (summaries.length === 0) {
    paragraphs.push(t(lang, "parent.family_sees_empty"));
  } else {
    paragraphs.push(
      [t(lang, "parent.family_sees_heading"), ...summaries.map((day) => dayLine(lang, day))].join(
        "\n",
      ),
    );
  }
  const read = await latestWeeklyReadLines(deps, member);
  if (read !== null) {
    paragraphs.push(`${t(lang, "parent.family_sees_weekly_read")}\n${read}`);
  }
  await reply(deps, deps.db, member, event, "family_sees", fitMessageText(paragraphs.join("\n\n")));
}

/**
 * "memories off": withdraws her memory yes and her keep proofs, and clears her suggestions, kept
 * words and open questions in Vela, under her member lock, as the app's "Turn off and clear" does.
 * Her ordinary chats and other choices stay. Answered every time, so she always hears it worked.
 */
/**
 * Her "memories off" (ADR-50): under her member row, which a keep also takes, nothing of hers is
 * kept past 30 days any more. Every live book entry of hers is removed by her (stories included, so
 * neither her family nor the book keeps them again), suggestions go, and keeping and suggesting stop
 * until "memories on". The older private-memories rows are cleared too.
 */
async function memoriesOff(deps: Deps, member: Member, event: InboundEvent, now: Date) {
  await deps.db.transaction(async (tx) => {
    await tx
      .update(members)
      .set({ memoriesOffAt: now })
      .where(and(eq(members.id, member.id), isNull(members.memoriesOffAt)));
    const kept = await tx
      .select({ exchangeId: bookEntries.exchangeId })
      .from(bookEntries)
      .where(and(eq(bookEntries.memberId, member.id), isNull(bookEntries.removedAt)))
      .for("update");
    for (const entry of kept) {
      await removeEntry(tx, entry.exchangeId, member.id, now);
    }
    await tx.delete(keepSuggestions).where(eq(keepSuggestions.memberId, member.id));
    await tx.delete(memoryStories).where(eq(memoryStories.memberId, member.id));
    await tx
      .update(consents)
      .set({ withdrawnAt: now })
      .where(
        and(
          eq(consents.memberId, member.id),
          inArray(consents.kind, ["rich_memories", "memory_keep"]),
          eq(consents.answer, "yes"),
          isNull(consents.withdrawnAt),
        ),
      );
    await tx.delete(memoryKeeps).where(eq(memoryKeeps.memberId, member.id));
    await tx.delete(memoryCandidates).where(eq(memoryCandidates.memberId, member.id));
    await tx
      .delete(memoryPermissionPresentations)
      .where(eq(memoryPermissionPresentations.memberId, member.id));
  });
  await reply(deps, deps.db, member, event, "memories_off", t(member.language, "memory.off_done"));
}

/** Her "memories on": her family may keep her answers again. What was removed stays removed. */
async function memoriesOn(deps: Deps, member: Member, event: InboundEvent) {
  await deps.db.transaction(async (tx) => {
    await tx
      .update(members)
      .set({ memoriesOffAt: null })
      .where(and(eq(members.id, member.id), isNotNull(members.memoriesOffAt)));
  });
  await reply(deps, deps.db, member, event, "memories_on", t(member.language, "memory.on_done"));
}

/**
 * Her "stop noticing" (ADR-63): her care yes is withdrawn and the needs not yet taken care of are
 * deleted, under her member row's lock, the lock noticing writes under. She is told either way.
 */
async function careNoticingOff(deps: Deps, member: Member, event: InboundEvent, now: Date) {
  await deps.db.transaction(async (tx) => {
    await tx
      .select({ id: members.id })
      .from(members)
      .where(eq(members.id, member.id))
      .for("update");
    await careOff(tx, member.id, now);
  });
  await reply(deps, deps.db, member, event, "care_off", t(member.language, "care.off_done"));
}

/**
 * One command from the kept-light member in her private chat. The caller matched the words; the
 * gate of §3.9 is checked again here. `tick` runs her schedule after a start.
 */
export async function handleParentCommand(
  deps: Deps,
  member: Member,
  command: ParentCommand,
  event: InboundEvent,
  tick: TickMember = tickMember,
): Promise<void> {
  if (event.conversation.kind !== "private") {
    return;
  }
  const family = await familyById(deps.db, member.familyId);
  if (family === null || !canAnswer(member, family)) {
    deps.logger.info("parent_command_ignored", { command, status: member.status });
    return;
  }
  const now = deps.clock.now();
  switch (command) {
    case "stop":
      await stop(deps, member, event, now);
      return;
    case "start": {
      const resumed = await start(deps, member, event, now);
      if (resumed) {
        await tick(deps, member.id);
      }
      return;
    }
    case "what_family_sees":
      await whatFamilySees(deps, member, family, event);
      return;
    case "memories_off":
      await memoriesOff(deps, member, event, now);
      return;
    case "memories_on":
      await memoriesOn(deps, member, event);
      return;
    case "care_off":
      await careNoticingOff(deps, member, event, now);
      return;
  }
}
