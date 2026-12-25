import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { beforeEach, describe, it } from "node:test";
import { validate } from "class-validator";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiException } from "../common/api-exception";
import { createTestContext } from "../testing/fixtures";
import { UserRole } from "../users/user-role.enum";
import { DuplicateEventSeriesDto } from "./dto/event-input.dto";

const status = (expected: number) => (error: unknown) =>
  error instanceof ApiException && error.getStatus() === expected;

describe("Пакетные повторы мероприятий", () => {
  let ctx: ReturnType<typeof createTestContext>;
  let actor: AuthenticatedUser;
  let sourceId: number;
  const dates = [
    "2026-10-27T12:00:00Z",
    "2026-11-03T12:00:00Z",
    "2026-11-10T12:00:00Z",
  ];

  beforeEach(async () => {
    ctx = createTestContext();
    const user = await ctx.persistence.users.create({
      login: "series-author",
      name: "Автор",
      passwordHash: "test-hash",
      role: UserRole.User,
    });
    actor = { id: user.id, role: user.role, sessionId: "test-session" };
    const source = await ctx.events.create(
      {
        sportId: 1,
        title: "Тренировка",
        description: "Встреча в парке",
        location: "Парк",
        latitude: 55.75,
        longitude: 37.61,
        startsAt: "2026-10-20T12:00:00Z",
        endsAt: "2026-10-20T13:30:00Z",
        equipment: ["Вода"],
      },
      actor,
    );
    sourceId = source.id;
  });

  it("копирует настройки и длительность, не переносит участников и повторяет результат даже после начала", async () => {
    const request = { requestId: randomUUID(), startsAt: dates };
    const [first, parallel] = await Promise.all([
      ctx.events.duplicateSeries(sourceId, actor, request),
      ctx.events.duplicateSeries(sourceId, actor, request),
    ]);
    assert.deepEqual(
      first.map((event) => event.id),
      parallel.map((event) => event.id),
    );
    assert.equal(ctx.persistence.store.state.events.length, 4);
    assert.equal(ctx.persistence.store.state.eventDuplications.length, 1);
    for (const [index, event] of first.entries()) {
      assert.equal(event.seriesSourceEventId, sourceId);
      assert.equal(event.startsAt, new Date(dates[index]!).toISOString());
      assert.equal(
        Date.parse(event.endsAt!) - Date.parse(event.startsAt),
        90 * 60000,
      );
      assert.equal(event.participantsCount, 0);
      assert.deepEqual(event.equipment, ["Вода"]);
      assert.equal(event.status, "published");
      assert.equal(event.version, 1);
    }
    ctx.clock.advanceSeconds(100 * 86400);
    const replay = await ctx.events.duplicateSeries(sourceId, actor, request);
    assert.deepEqual(
      replay.map((event) => event.id),
      first.map((event) => event.id),
    );
    await assert.rejects(
      ctx.events.duplicateSeries(sourceId, actor, {
        ...request,
        startsAt: [dates[0]!],
      }),
      status(409),
    );
  });

  it("откатывает все созданные копии и ключ при ошибке сохранения второй копии", async () => {
    const request = { requestId: randomUUID(), startsAt: dates };
    const originalRun = ctx.persistence.transactions.run.bind(
      ctx.persistence.transactions,
    );
    ctx.persistence.transactions.run = (work) =>
      originalRun(async (repos) => {
        const create = repos.events.create.bind(repos.events);
        let calls = 0;
        repos.events.create = async (...args) => {
          if (++calls === 2) throw new Error("storage failure");
          return create(...args);
        };
        return work(repos);
      });
    await assert.rejects(
      ctx.events.duplicateSeries(sourceId, actor, request),
      /storage failure/,
    );
    assert.equal(ctx.persistence.store.state.events.length, 1);
    assert.equal(ctx.persistence.store.state.eventDuplications.length, 0);
    ctx.persistence.transactions.run = originalRun;
    assert.equal(
      (await ctx.events.duplicateSeries(sourceId, actor, request)).length,
      3,
    );
  });

  it("проверяет автора, роль, существование события, порядок, диапазон и будущие даты без записей", async () => {
    const request = { requestId: randomUUID(), startsAt: dates };
    await assert.rejects(
      ctx.events.duplicateSeries(sourceId, { ...actor, id: 999 }, request),
      status(403),
    );
    await assert.rejects(
      ctx.events.duplicateSeries(
        sourceId,
        { ...actor, role: UserRole.Admin },
        request,
      ),
      status(403),
    );
    await assert.rejects(
      ctx.events.duplicateSeries(999, actor, request),
      status(404),
    );
    for (const startsAt of [
      [],
      [...dates].reverse(),
      [dates[0]!, dates[0]!],
      ["bad"],
      [ctx.clock.now().toISOString()],
      Array(13).fill(dates[0]!),
    ]) {
      await assert.rejects(
        ctx.events.duplicateSeries(sourceId, actor, { ...request, startsAt }),
        status(400),
      );
    }
    assert.equal(ctx.persistence.store.state.events.length, 1);
    assert.equal(ctx.persistence.store.state.eventDuplications.length, 0);
  });

  it("валидирует UUID, часовой пояс, пустые, повторяющиеся и слишком длинные массивы на границе API", async () => {
    const dto = (changes: Partial<DuplicateEventSeriesDto>) =>
      Object.assign(new DuplicateEventSeriesDto(), {
        requestId: randomUUID(),
        startsAt: dates,
        ...changes,
      });
    assert.deepEqual(await validate(dto({})), []);
    for (const changes of [
      { requestId: "bad" },
      { startsAt: [] },
      { startsAt: Array(13).fill(dates[0]!) },
      { startsAt: [dates[0]!, dates[0]!] },
      { startsAt: ["2026-10-27T12:00:00.000"] },
      { startsAt: ["2026-02-30T12:00:00Z"] },
    ])
      assert.ok((await validate(dto(changes))).length > 0);
  });
});
