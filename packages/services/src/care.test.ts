/**
 * Care (ADR-63): Vela notices an everyday need in her own words, only under her yes; the founder
 * checks it; her family takes care of it with one tap; she gets a warm line in their name, never a
 * link or a price; and she can say "no need" or stop noticing in one reply. Synthetic family only.
 */
import { ApiCare, type InboundEvent } from "@vela/contracts";
import { t } from "@vela/copy";
import { encodeButton } from "@vela/core";
import {
  adminAccessLog,
  answers,
  careNeeds,
  consents,
  type Exchange,
  events,
  members,
  outbound,
  users,
} from "@vela/db";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { SessionIdentity } from "./api-access.ts";
import { ApiIdempotencyError } from "./api-idempotency.ts";
import {
  actOnCareNeed,
  askCareConsent,
  CARE_NEED_DAYS,
  careThanksLine,
  deleteExpiredCareNeeds,
  loadApiCare,
  noticeCareNeeds,
  reviewCareNeed,
} from "./care.ts";
import { loadCareNumbers } from "./care-numbers.ts";
import { VelaError } from "./errors.ts";
import { handleInbound } from "./inbound/router.ts";
import { createHarness, type Harness } from "./testing/harness.ts";
import {
  type SeededFamily,
  seedExchange,
  seedFamily,
  seedGroupMember,
  seedHealthWordsConsent,
} from "./testing/seed.ts";

let h: Harness;
let seed: SeededFamily;
let samMemberId: string;
const mia: SessionIdentity = { authSubject: "auth|Mia", sessionId: "session-mia" };
const sam: SessionIdentity = { authSubject: "auth|Sam", sessionId: "session-sam" };
const stranger: SessionIdentity = { authSubject: "auth|nobody", sessionId: "session-x" };
const DAY = 86_400_000;
let day = 0;
let tapped = 0;

beforeAll(async () => {
  h = await createHarness({ config: { care: true, careReview: true } });
}, 60_000);
afterAll(async () => {
  await h.close();
});
beforeEach(async () => {
  await h.reset();
  h.config.care = true;
  h.config.careReview = true;
  day = 0;
  seed = await seedFamily(h.db, { now: h.clock.now() });
  await account(mia, "Mia", seed.organiser.id);
  const brother = await seedGroupMember(h.db, seed, {
    now: h.clock.now(),
    name: "Sam",
    externalId: "3001",
  });
  samMemberId = brother.member.id;
  await account(sam, "Sam", brother.member.id);
});

async function account(identity: SessionIdentity, name: string, memberId: string) {
  const [user] = await h.db
    .insert(users)
    .values({ authSubject: identity.authSubject, displayName: name })
    .returning();
  if (user === undefined) throw new Error(`expected an account for ${name}`);
  await h.db.update(members).set({ userId: user.id }).where(eq(members.id, memberId));
}

async function her() {
  const [row] = await h.db.select().from(members).where(eq(members.id, seed.member.id));
  if (row === undefined) throw new Error("Missing her");
  return row;
}

/** Her care yes, as her tap records it, at `at`. */
async function careYes(at = new Date(h.clock.now().getTime() - DAY)) {
  await h.db.insert(consents).values({
    memberId: seed.member.id,
    subjectRef: `member:${seed.member.id}`,
    kind: "care_noticing",
    answer: "yes",
    textVersion: "consent.care_noticing@1",
    lang: seed.member.language,
    channel: "telegram",
    givenAt: at,
    evidence: { chat_id: seed.memberLink.externalId, message_id: "9" },
  });
}

const NO_FLAG = {
  flag: {
    ok: true as const,
    value: { flag: false, category: null, severity: null, evidenceQuote: null },
    record: {} as never,
  },
};

/** One answered morning in her words, read for needs as the pipeline does. */
async function notice(text: string, options: { flagged?: boolean } = {}) {
  day += 1;
  const exchange: Exchange = await seedExchange(h.db, seed, {
    date: `2026-09-${String(10 + day).padStart(2, "0")}`,
  });
  const [answer] = await h.db
    .insert(answers)
    .values({
      exchangeId: exchange.id,
      memberId: seed.member.id,
      kind: "text",
      channel: "telegram",
      payload: { text },
      receivedAt: h.clock.now(),
    })
    .returning();
  if (answer === undefined) throw new Error("Missing answer");
  const screen =
    options.flagged === true
      ? {
          flag: {
            ...NO_FLAG.flag,
            value: { flag: true, category: "fall", severity: "high", evidenceQuote: null },
          } as never,
        }
      : NO_FLAG;
  return noticeCareNeeds(
    h.deps,
    { answer, member: await her(), family: seed.family, exchange, askerName: "Mia" },
    screen,
    async () => {},
  );
}

const allNeeds = () => h.db.select().from(careNeeds);

async function read(who: SessionIdentity = mia) {
  const found = await loadApiCare(h.deps, who, seed.family.id, h.clock.now());
  return found === null ? null : ApiCare.parse(found);
}

function act(who: SessionIdentity, needId: string, input: unknown, key = `k-${Math.random()}`) {
  return actOnCareNeed(h.deps, who, key, needId, input);
}

async function approvedNeed(text = "Fine today. Oh, the rice is almost gone.") {
  await careYes();
  expect(await notice(text)).toBe(1);
  const [need] = await allNeeds();
  if (need === undefined) throw new Error("expected a need");
  expect(await reviewCareNeed(h.deps, "founder@example.com", need.id, approved(need))).toBe(
    "approved",
  );
  return need;
}

function approved(need: { line: string | null; item: string | null }) {
  return { approve: true as const, line: need.line ?? "", item: need.item };
}

function tap(buttonData: string): InboundEvent {
  tapped += 1;
  return {
    channel: "telegram",
    eventId: `tg:care:${tapped}`,
    at: h.clock.now().toISOString(),
    kind: "button",
    sender: { externalUserId: seed.memberLink.externalId },
    conversation: { externalId: seed.memberLink.externalId, kind: "private" },
    messageId: String(900 + tapped),
    buttonData,
    callbackId: `cb:care:${tapped}`,
  };
}

function said(text: string): InboundEvent {
  tapped += 1;
  return {
    channel: "telegram",
    eventId: `tg:care:${tapped}`,
    at: h.clock.now().toISOString(),
    kind: "text",
    text,
    sender: { externalUserId: seed.memberLink.externalId },
    conversation: { externalId: seed.memberLink.externalId, kind: "private" },
    messageId: String(900 + tapped),
  };
}

const sentToHer = () => h.db.select().from(outbound).where(eq(outbound.memberId, seed.member.id));

describe("noticing a need", () => {
  it("reads nothing before her yes, and nothing with the switch off", async () => {
    expect(await notice("The rice is almost gone.")).toBe(0);
    expect(h.ai.calls.filter((call) => call.call === "care_needs")).toHaveLength(0);
    await careYes();
    h.config.care = false;
    expect(await notice("The rice is almost gone.")).toBe(0);
    expect(await allNeeds()).toEqual([]);
  });

  it("reads only answers given after her yes", async () => {
    await careYes(new Date(h.clock.now().getTime() + DAY));
    expect(await notice("The rice is almost gone.")).toBe(0);
    expect(await allNeeds()).toEqual([]);
  });

  it("keeps a plainly stated need for the founder's check, in her own words", async () => {
    await careYes();
    expect(await notice("Fine today. Oh, the rice is almost gone.")).toBe(1);
    const [need] = await allNeeds();
    expect(need).toMatchObject({
      kind: "groceries",
      quote: "the rice is almost gone",
      item: "rice",
      status: "review",
    });
    expect(need?.expiresAt.getTime()).toBe(h.clock.now().getTime() + CARE_NEED_DAYS * DAY);
    // Waiting for review, the family sees nothing yet.
    expect((await read())?.needs).toEqual([]);
  });

  it("goes straight to the family when the review switch is off", async () => {
    h.config.careReview = false;
    await careYes();
    await notice("the rice is almost gone");
    expect((await read())?.needs).toHaveLength(1);
  });

  it("drops a health need without her health-words yes, and keeps it with one", async () => {
    await careYes();
    expect(await notice("my refill is waiting at the pharmacy")).toBe(0);
    await seedHealthWordsConsent(h.db, seed, {
      at: new Date(h.clock.now().getTime() - DAY),
      answer: "yes",
      textVersion: "consent.health_words@2",
    });
    h.clock.advance(4 * DAY);
    expect(await notice("my refill is waiting at the pharmacy")).toBe(1);
  });

  it("never reads a flagged answer: a fall goes through the flag, not a shop", async () => {
    await careYes();
    expect(await notice("the rice is almost gone", { flagged: true })).toBe(0);
    expect(h.ai.calls.filter((call) => call.call === "care_needs")).toHaveLength(0);
  });

  it("does not repeat a waiting need of the same kind within three days", async () => {
    await careYes();
    expect(await notice("the rice is almost gone")).toBe(1);
    h.clock.advance(DAY);
    expect(await notice("I said it, the rice is almost gone")).toBe(0);
    h.clock.advance(3 * DAY);
    expect(await notice("the rice is almost gone again")).toBe(1);
  });

  it("refuses a need whose quote is not in her words", async () => {
    await careYes();
    h.ai.careNeeds = async () => ({
      ok: true,
      value: {
        needs: [{ kind: "groceries", quote: "buy me eggs", line: "Needs eggs", item: "eggs" }],
      },
      record: {} as never,
    });
    expect(await notice("All good here.")).toBe(0);
  });
});

describe("her yes", () => {
  it("is asked in her chat by a family member, once a week at most, and recorded on her tap", async () => {
    const asked = await askCareConsent(h.deps, mia, "ask-1", seed.family.id, {
      member_id: seed.member.id,
    });
    expect(asked.response).toMatchObject({ status: 200, body: { state: "asked" } });
    expect((await sentToHer()).some((row) => row.kind === "consent")).toBe(true);
    await expect(
      askCareConsent(h.deps, sam, "ask-2", seed.family.id, { member_id: seed.member.id }),
    ).rejects.toMatchObject({ code: "conflict" });

    await handleInbound(h.deps, [
      tap(encodeButton({ type: "care_permission", memberId: seed.member.id, accept: true })),
    ]);
    const yes = await h.db
      .select()
      .from(consents)
      .where(and(eq(consents.memberId, seed.member.id), eq(consents.kind, "care_noticing")));
    expect(yes).toMatchObject([{ answer: "yes", textVersion: "consent.care_noticing@1" }]);
    expect((await read())?.parents[0]).toMatchObject({ state: "yes", can_ask: false });
  });

  it("cannot be asked by a stranger, or for someone who is not her", async () => {
    const deps = h.deps;
    await expect(
      askCareConsent(deps, stranger, "ask-x", seed.family.id, { member_id: seed.member.id }),
    ).rejects.toBeInstanceOf(VelaError);
    await expect(
      askCareConsent(deps, mia, "ask-y", seed.family.id, { member_id: samMemberId }),
    ).rejects.toMatchObject({ code: "not_found" });
    await expect(
      askCareConsent(deps, mia, "ask-z", seed.family.id, { member_id: "nope" }),
    ).rejects.toBeInstanceOf(ApiIdempotencyError);
  });

  it("is withdrawn with one reply, which takes every untaken need with it", async () => {
    await careYes();
    await notice("the rice is almost gone");
    await handleInbound(h.deps, [said("stop noticing")]);
    expect(await allNeeds()).toEqual([]);
    const rows = await h.db
      .select()
      .from(consents)
      .where(and(eq(consents.memberId, seed.member.id), eq(consents.kind, "care_noticing")));
    expect(rows[0]?.withdrawnAt).not.toBeNull();
    expect(JSON.stringify((await sentToHer()).map((row) => row.payload))).toContain(
      t("en", "care.off_done"),
    );
    h.clock.advance(4 * DAY);
    expect(await notice("the rice is almost gone")).toBe(0);
  });

  it("is withdrawn in Traditional Chinese too", async () => {
    await careYes();
    await handleInbound(h.deps, [said("不用再留意")]);
    const rows = await h.db.select().from(consents).where(eq(consents.kind, "care_noticing"));
    expect(rows[0]?.withdrawnAt).not.toBeNull();
  });
});

describe("the founder's check", () => {
  it("approves with a corrected line, logged in her family's access log", async () => {
    await careYes();
    await notice("the rice is almost gone");
    const [need] = await allNeeds();
    if (need === undefined) throw new Error("expected a need");
    expect(
      await reviewCareNeed(h.deps, "founder@example.com", need.id, {
        approve: true,
        line: "Rice is running low",
        item: "rice",
      }),
    ).toBe("approved");
    expect((await read())?.needs[0]).toMatchObject({ line: "Rice is running low" });
    const log = await h.db.select().from(adminAccessLog);
    expect(log).toMatchObject([{ action: "care_approve", what: `care_need:${need.id}:groceries` }]);
    expect(await reviewCareNeed(h.deps, "founder@example.com", need.id, approved(need))).toBe(
      "not_found",
    );
  });

  it("refuses a line with a link or a price", async () => {
    await careYes();
    await notice("the rice is almost gone");
    const [need] = await allNeeds();
    if (need === undefined) throw new Error("expected a need");
    for (const line of ["Rice at https://shop.example", "Rice NT$300"]) {
      expect(
        await reviewCareNeed(h.deps, "founder@example.com", need.id, {
          approve: true,
          line,
          item: null,
        }),
      ).toBe("not_found");
    }
  });

  it("drops a need and its words at once", async () => {
    await careYes();
    await notice("the rice is almost gone");
    const [need] = await allNeeds();
    if (need === undefined) throw new Error("expected a need");
    expect(
      await reviewCareNeed(h.deps, "founder@example.com", need.id, {
        approve: false,
        reason: "not_a_need",
      }),
    ).toBe("dropped");
    expect((await allNeeds())[0]).toMatchObject({
      status: "dropped",
      quote: null,
      line: null,
      item: null,
    });
  });
});

describe("the family takes care of it", () => {
  it("shows the need to her family but never to her, with Taiwan's shops", async () => {
    const need = await approvedNeed();
    const care = await read();
    expect(care?.needs).toMatchObject([
      { id: need.id, about_name: seed.member.addressForm ?? seed.member.displayName },
    ]);
    expect(care?.needs[0]?.shops.map((shop) => shop.shop)).toEqual(["pxgo", "momo"]);
    expect(await read(stranger)).toBeNull();
  });

  it("sends her a warm line in the doer's name, with no link or price, and ends the card", async () => {
    const need = await approvedNeed();
    const shop = await act(mia, need.id, { action: "shop", shop: "momo" });
    expect(shop.response.status).toBe(200);
    expect((await read())?.needs[0]?.opened_shop).toBe("momo");

    const done = await act(mia, need.id, { action: "done" });
    expect(done.response).toMatchObject({ status: 200, body: { status: "done" } });
    expect(done.after.outboundIds).toHaveLength(1);
    const warm = (await sentToHer()).filter((row) => row.kind === "system");
    expect(warm).toHaveLength(1);
    const payload = warm[0]?.payload as { message?: { text?: unknown } } | undefined;
    const text = String(payload?.message?.text);
    expect(text).toContain(careThanksLine("en", "groceries", "rice"));
    expect(text).toContain("Mia");
    expect(text).not.toMatch(/https?:|www\.|NT\$|\$\d/);

    const after = await read(sam);
    expect(after?.needs).toEqual([]);
    expect(after?.done).toMatchObject([{ status: "done", by_name: "Mia", line: need.line }]);
    // No money anywhere in what the family sees.
    expect(JSON.stringify(after)).not.toMatch(/NT\$|price|amount|total/i);

    await expect(act(sam, need.id, { action: "call" })).rejects.toMatchObject({
      code: "conflict",
    });
  });

  it("passes it to a sibling: hidden from the one who passed it, shown to the rest", async () => {
    const need = await approvedNeed();
    await act(mia, need.id, { action: "sibling" });
    expect((await read(mia))?.needs).toEqual([]);
    expect((await read(sam))?.needs).toMatchObject([{ id: need.id, passed_by_name: "Mia" }]);
  });

  it("replays the same tap with the same key, and refuses a stranger", async () => {
    const need = await approvedNeed();
    const first = await act(mia, need.id, { action: "call" }, "same");
    const again = await act(mia, need.id, { action: "call" }, "same");
    expect(again.replayed).toBe(true);
    expect(again.response).toEqual(first.response);
    await expect(act(stranger, need.id, { action: "call" })).rejects.toBeInstanceOf(VelaError);
    await expect(act(mia, need.id, { action: "shop" })).rejects.toBeInstanceOf(ApiIdempotencyError);
  });

  it("lets her say there is no need: the words go, the family sees she said so", async () => {
    const need = await approvedNeed();
    await act(mia, need.id, { action: "done" });
    await handleInbound(h.deps, [tap(encodeButton({ type: "care_no_need", needId: need.id }))]);
    const [row] = await allNeeds();
    expect(row).toMatchObject({ status: "declined", quote: null, line: null, item: null });
    expect((await read(sam))?.done).toMatchObject([{ status: "declined", line: null }]);
  });
});

describe("retention and the numbers", () => {
  it("deletes a need when its words age out", async () => {
    await approvedNeed();
    expect(await deleteExpiredCareNeeds(h.db, h.clock.now())).toBe(0);
    h.clock.advance((CARE_NEED_DAYS + 1) * DAY);
    expect(await deleteExpiredCareNeeds(h.db, h.clock.now())).toBe(1);
    expect(await allNeeds()).toEqual([]);
    // The counts stay, without words.
    const counted = await h.db.select().from(events).where(eq(events.name, "care_need_noticed"));
    expect(counted).toHaveLength(1);
    expect(JSON.stringify(counted[0]?.props)).not.toContain("rice");
  });

  it("counts needs, review drops, actions, and her answer rate before and after her yes", async () => {
    const need = await approvedNeed();
    await act(mia, need.id, { action: "done" });
    const numbers = await loadCareNumbers(h.deps, h.clock.now());
    expect(numbers).toMatchObject({
      noticed: 1,
      familiesWithYes: 1,
      reviewed: { approved: 1, edited: 0, dropped: 0 },
      droppedShare: 0,
      actedShare: 1,
    });
    expect(numbers.parents).toHaveLength(1);
  });
});
