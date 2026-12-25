import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createInMemoryPersistence,
  FakeClock,
} from "../testing/in-memory-persistence";
import { NewParticipation } from "./participations.repository";
import { ParticipationStatus as S } from "./participation-status.enum";
import { ApiException } from "../common/api-exception";

function participation(userId = 2, status = S.Confirmed): NewParticipation {
  return {
    eventId: 1,
    userId,
    status,
    teamId: null,
    roleSlotId: null,
    message: null,
    answer: null,
    decisionReason: null,
    decidedByUserId: null,
    decidedAt: null,
    inviteId: null,
    firstTime: false,
    meetRequest: false,
  };
}
describe("participation persistence", () => {
  it("creates, looks up, updates the same record, and protects stored references", async () => {
    const clock = new FakeClock();
    const { participations: repo } = createInMemoryPersistence(clock);
    const saved = await repo.create(participation());
    saved.message = "local mutation";
    assert.equal((await repo.findById(saved.id))!.message, null);
    assert.equal((await repo.findByEventAndUser(1, 2))!.id, saved.id);
    assert.equal(await repo.findById(999), null);
    assert.equal(await repo.findByEventAndUser(2, 2), null);
    clock.advanceSeconds(10);
    const updated = await repo.update(saved.id, {
      status: S.Cancelled,
      message: "new",
    });
    assert.equal(updated.id, saved.id);
    assert.equal(updated.createdAt.getTime(), saved.createdAt.getTime());
    assert.equal(
      updated.updatedAt.getTime() - saved.updatedAt.getTime(),
      10000,
    );
    assert.equal(await repo.countConfirmed(1), 0);
    await repo.update(saved.id, { status: S.Pending, message: undefined });
    assert.equal((await repo.findById(saved.id))!.message, "new");
    await assert.rejects(
      repo.update(999, { status: S.Pending }),
      (e: unknown) => e instanceof ApiException && e.getStatus() === 404,
    );
  });

  it("rejects duplicate pairs including concurrent creates", async () => {
    const { participations: repo } = createInMemoryPersistence(new FakeClock());
    const results = await Promise.allSettled([
      repo.create(participation()),
      repo.create(participation()),
    ]);
    assert.equal(
      results.filter((result) => result.status === "fulfilled").length,
      1,
    );
    const rejected = results.find((result) => result.status === "rejected");
    assert.ok(rejected && rejected.status === "rejected");
    assert.ok(rejected.reason instanceof ApiException);
    assert.equal(rejected.reason.getStatus(), 409);
  });

  it("counts only confirmed, filters and paginates without changing stored order", async () => {
    const { participations: repo } = createInMemoryPersistence(new FakeClock());
    for (const [i, status] of Object.values(S).entries())
      await repo.create(participation(i + 2, status));
    await repo.create({ ...participation(100), eventId: 2 });
    assert.equal(await repo.countConfirmed(1), 1);
    const all = await repo.list({ eventId: 1, page: 1, limit: 2 });
    assert.equal(all.total, 6);
    assert.deepEqual(
      all.items.map((item) => item.id),
      [6, 5],
    );
    const next = await repo.list({ eventId: 1, page: 2, limit: 2 });
    assert.deepEqual(
      next.items.map((item) => item.id),
      [4, 3],
    );
    assert.equal(
      (
        await repo.list({
          userId: 100,
          status: S.Confirmed,
          page: 1,
          limit: 10,
        })
      ).total,
      1,
    );
    all.items[0]!.status = S.Confirmed;
    assert.equal(await repo.countConfirmed(1), 1);
  });

  it("shares transaction repositories and rolls back create and update", async () => {
    const p = createInMemoryPersistence(new FakeClock());
    const original = await p.participations.create(participation());
    await assert.rejects(
      p.transactions.run(async ({ participations: repo }) => {
        await repo.update(original.id, { status: S.Cancelled });
        await repo.create(participation(3));
        throw new Error("rollback");
      }),
      /rollback/,
    );
    assert.equal(await p.participations.countConfirmed(1), 1);
    assert.equal(await p.participations.findByEventAndUser(1, 3), null);
    await p.transactions.run(async ({ participations: repo }) => {
      await repo.create(participation(3));
    });
    assert.equal(await p.participations.countConfirmed(1), 2);
  });
});
