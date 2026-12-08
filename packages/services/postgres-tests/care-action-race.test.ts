/**
 * Two of her family tapping the same care card at once (ADR-63), on independent PostgreSQL
 * connections. A tap takes the need's row lock and acts only while the need still waits, so the
 * second tap waits for the first, then finds it ended and is refused (409): she never gets two warm
 * lines, and "Mia is calling" never overwrites "Sam took care of it". The holder is the first tap,
 * the need locked and marked done, not yet committed. Without the lock the second tap reads the need
 * as still open and overwrites it after the commit.
 */
import { answers, careNeeds, members, users, type VelaDatabase } from "@vela/db";
import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { SessionIdentity } from "../src/api-access.ts";
import { ApiIdempotencyError } from "../src/api-idempotency.ts";
import { actOnCareNeed } from "../src/care.ts";
import { seedExchange, seedFamily, seedGroupMember } from "../src/testing/seed.ts";
import { NOW, openPostgresHarness, type PostgresHarness, type RaceClient } from "./testing.ts";

let pg: PostgresHarness;
let seeder: RaceClient;
const mia: SessionIdentity = { authSubject: "pg-race|mia", sessionId: "session-mia" };
const sam: SessionIdentity = { authSubject: "pg-race|sam", sessionId: "session-sam" };

beforeAll(async () => {
  pg = await openPostgresHarness();
}, 60_000);
beforeEach(async () => {
  await pg.reset();
  seeder = await pg.client("seed");
});
afterEach(async () => {
  await pg.cleanup();
});
afterAll(async () => {
  await pg?.close();
});

async function account(
  db: VelaDatabase,
  identity: SessionIdentity,
  name: string,
  memberId: string,
) {
  const [user] = await db
    .insert(users)
    .values({ authSubject: identity.authSubject, displayName: name })
    .returning();
  if (user === undefined) throw new Error(`expected ${name}'s account`);
  await db.update(members).set({ userId: user.id }).where(eq(members.id, memberId));
}

/** A synthetic family with one open need, approved and on their Today. */
async function seedNeed(db: VelaDatabase) {
  const family = await seedFamily(db, { now: NOW });
  await account(db, mia, "Mia", family.organiser.id);
  const brother = await seedGroupMember(db, family, { now: NOW, name: "Sam", externalId: "3001" });
  await account(db, sam, "Sam", brother.member.id);
  const exchange = await seedExchange(db, family, { date: "2026-09-13", state: "answered" });
  const [answer] = await db
    .insert(answers)
    .values({
      exchangeId: exchange.id,
      memberId: family.member.id,
      kind: "text",
      channel: "telegram",
      payload: { text: "the rice is almost gone" },
      receivedAt: NOW,
    })
    .returning();
  if (answer === undefined) throw new Error("expected an answer");
  const [need] = await db
    .insert(careNeeds)
    .values({
      familyId: family.family.id,
      memberId: family.member.id,
      answerId: answer.id,
      kind: "groceries",
      quote: "the rice is almost gone",
      line: "Needs rice",
      item: "rice",
      status: "open",
      createdAt: NOW,
      expiresAt: new Date(NOW.getTime() + 30 * 86_400_000),
    })
    .returning();
  if (need === undefined) throw new Error("expected a need");
  return { family, need, samId: brother.member.id };
}

describe("two taps on one care card on independent PostgreSQL connections", () => {
  it("refuses the second once the first ended the need", async () => {
    const { need, samId } = await seedNeed(seeder.db);
    const [writer, holder] = await pg.clientPool("care", 2);
    if (writer === undefined || holder === undefined) throw new Error("expected two connections");

    const held = await pg.holdRows(holder, async (tx) => {
      await tx.select().from(careNeeds).where(eq(careNeeds.id, need.id)).for("update");
      await tx
        .update(careNeeds)
        .set({ status: "done", handledBy: samId, handledAt: NOW })
        .where(eq(careNeeds.id, need.id));
    });
    const deps = pg.jobDeps(writer);
    const calling = pg.track(
      actOnCareNeed({ ...deps, config: { ...deps.config, care: true } }, mia, "call", need.id, {
        action: "call",
      }),
    );
    await pg.waitForRowLockWaitOrCompletion(writer, [holder], calling);
    await held.release();
    const [result] = await pg.settle("the second tap", [calling]);

    expect(result?.status).toBe("rejected");
    const reason = result?.status === "rejected" ? result.reason : null;
    expect(reason).toBeInstanceOf(ApiIdempotencyError);
    expect((reason as ApiIdempotencyError).code).toBe("conflict");
    const [row] = await seeder.db.select().from(careNeeds).where(eq(careNeeds.id, need.id));
    expect(row).toMatchObject({ status: "done", handledBy: samId });
  });
});
