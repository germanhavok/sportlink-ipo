import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiException } from "../common/api-exception";
import { createTestContext } from "../testing/fixtures";
import { UserRole } from "../users/user-role.enum";
import {
  ActivityFormat,
  EventStatus,
  RegistrationMode,
} from "./activity-format";
import { CreateEventDto } from "./dto/event-input.dto";
import { resolveEventValues } from "./event-rules";
import { ParticipationStatus } from "../participations/participation-status.enum";

const status = (expected: number) => (error: unknown) =>
  error instanceof ApiException && error.getStatus() === expected;

const input = (overrides: Partial<CreateEventDto> = {}): CreateEventDto => ({
  sportId: 1,
  title: "Встреча 100%_\\",
  description: "Совместная тренировка",
  location: "Вход в парк",
  latitude: 55.75,
  longitude: 37.61,
  startsAt: "2026-10-20T12:00:00.000Z",
  registrationMode: RegistrationMode.Free,
  ...overrides,
});

describe("EventsService и общее хранилище в памяти", () => {
  let ctx: ReturnType<typeof createTestContext>;
  let alice: AuthenticatedUser;
  let bob: AuthenticatedUser;

  beforeEach(async () => {
    ctx = createTestContext();
    const createActor = async (login: string): Promise<AuthenticatedUser> => {
      const user = await ctx.persistence.users.create({
        login,
        name: login,
        passwordHash: "test-hash",
        role: UserRole.User,
      });
      return { id: user.id, role: user.role, sessionId: "test-session" };
    };
    alice = await createActor("alice");
    bob = await createActor("bob");
  });

  it("сразу публикует встречу со связями и подсказкой спорта без раскрытия аккаунта", async () => {
    await ctx.persistence.sports.updateVersioned(1, 1, {
      defaultFormat: ActivityFormat.CoachedSession,
    });
    const event = await ctx.events.create(
      input({ maxParticipants: 10, hostName: "Тренер" }),
      alice,
    );
    assert.equal(event.status, EventStatus.Published);
    assert.equal(event.version, 1);
    assert.equal(event.format, ActivityFormat.CoachedSession);
    assert.deepEqual(event.organizer, { id: alice.id, name: "alice" });
    assert.deepEqual(event.sport, {
      id: 1,
      name: "Футбол",
      isAdminDefined: true,
    });
    assert.equal(event.createdAt, ctx.clock.now().toISOString());
    assert.equal(event.endsAt, null);
    assert.equal((await ctx.events.publicCard(event.id)).id, event.id);
    assert.equal((await ctx.events.list({})).total, 1);
    assert.equal((await ctx.events.list({}, alice.id)).total, 1);
    assert.equal((await ctx.events.list({}, bob.id)).total, 0);
  });

  it("отклоняет неверный спорт, роль и неполное событие без записи", async () => {
    await assert.rejects(
      ctx.events.create(input({ sportId: 999 }), alice),
      status(400),
    );
    for (const role of [UserRole.Organization, UserRole.Admin]) {
      await assert.rejects(
        ctx.events.create(input(), { ...alice, role }),
        status(403),
      );
    }
    await assert.rejects(
      ctx.events.create(input({ title: "" }), alice),
      status(400),
    );
    assert.equal(ctx.persistence.store.state.events.length, 0);
  });

  it("сохраняет поля PATCH, очищает nullable и проверяет итоговое состояние", async () => {
    const event = await ctx.events.create(
      input({ skillLevel: "Любитель" }),
      alice,
    );
    ctx.clock.advanceSeconds(10);
    const updated = await ctx.events.update(event.id, alice, 1, {
      title: "Новое",
      skillLevel: null,
    });
    assert.equal(updated.title, "Новое");
    assert.equal(updated.skillLevel, null);
    assert.equal(updated.description, event.description);
    assert.equal(updated.createdAt, event.createdAt);
    assert.equal(updated.updatedAt, ctx.clock.now().toISOString());
    assert.equal(updated.version, 2);
    await assert.rejects(
      ctx.events.update(event.id, alice, 2, {
        format: ActivityFormat.PlayerGame,
      }),
      status(400),
    );
    await assert.rejects(
      ctx.events.update(event.id, alice, 2, {}),
      status(400),
    );
    assert.deepEqual((await ctx.events.list({}, alice.id)).items, [updated]);
  });

  it("проверяет отсутствие, владельца и версию перед правкой", async () => {
    const event = await ctx.events.create(input(), alice);
    await assert.rejects(
      ctx.events.update(999, alice, 1, { title: "X" }),
      status(404),
    );
    await assert.rejects(
      ctx.events.update(event.id, bob, 1, { title: "X" }),
      status(403),
    );
    await assert.rejects(
      ctx.events.update(event.id, alice, 9, { title: "X" }),
      status(412),
    );
    assert.deepEqual((await ctx.events.list({}, alice.id)).items, [event]);
  });

  it("отменяет окончательно, повтор не меняет версию, а история сохраняет причину", async () => {
    const event = await ctx.events.create(input(), alice);
    const cancelled = await ctx.events.cancel(event.id, alice, 1, {
      reason: "Дождь",
    });
    assert.equal(cancelled.status, EventStatus.Cancelled);
    assert.equal(cancelled.version, 2);
    assert.equal(cancelled.cancelReason, "Дождь");
    assert.equal((await ctx.events.publicCard(event.id)).cancelReason, "Дождь");
    ctx.clock.advanceSeconds(10);
    assert.deepEqual(
      await ctx.events.cancel(event.id, alice, 2, { reason: "Другое" }),
      cancelled,
    );
    await assert.rejects(
      ctx.events.cancel(event.id, alice, 1, {}),
      status(412),
    );
    await assert.rejects(
      ctx.events.update(event.id, alice, 2, { title: "Вернуть" }),
      status(409),
    );
    assert.equal((await ctx.events.list({})).total, 0);
    assert.equal(
      (await ctx.events.list({}, alice.id)).items[0].cancelReason,
      "Дождь",
    );
  });

  it("не создаёт и не переносит встречу в прошлое, после начала правка запрещена", async () => {
    await assert.rejects(
      ctx.events.create(
        input({ startsAt: ctx.clock.now().toISOString() }),
        alice,
      ),
      status(400),
    );
    const event = await ctx.events.create(input(), alice);
    await assert.rejects(
      ctx.events.update(event.id, alice, 1, {
        startsAt: ctx.clock.now().toISOString(),
      }),
      status(400),
    );
    ctx.clock.advanceSeconds(86400);
    await assert.rejects(
      ctx.events.update(event.id, alice, 1, { title: "Поздно" }),
      status(409),
    );
    assert.equal((await ctx.events.publicCard(event.id)).version, 1);
  });

  it("повторяет фильтры, буквальный поиск, границы дат и стабильную пагинацию", async () => {
    const first = await ctx.events.create(input(), alice);
    const second = await ctx.events.create(
      input({
        sportId: 2,
        title: "Вторая",
        registrationMode: RegistrationMode.Application,
      }),
      alice,
    );
    await ctx.events.create(
      input({
        sportId: 2,
        title: "Другое",
        description: "Другое",
        location: "Другое",
        registrationMode: RegistrationMode.Application,
      }),
      bob,
    );
    const page = await ctx.events.list({ page: 2, limit: 1 });
    assert.equal(page.total, 3);
    assert.equal(page.items[0].id, second.id);
    for (const filter of [
      { search: "  100%_\\  " },
      { search: "ТРЕНИРОВКА", sportId: 1 },
      { search: "ПАРК", registrationMode: RegistrationMode.Free },
      { format: ActivityFormat.OpenGroup, sportId: 1 },
      { id: first.id },
    ]) {
      assert.deepEqual(
        (await ctx.events.list(filter)).items.map((e) => e.id),
        [first.id],
      );
    }
    assert.equal((await ctx.events.list({ from: input().startsAt })).total, 3);
    assert.equal((await ctx.events.list({ to: input().startsAt })).total, 0);
    assert.equal(
      (await ctx.events.list({ page: 4, limit: 1 })).items.length,
      0,
    );
    await assert.rejects(
      ctx.events.list({ from: input().startsAt, to: input().startsAt }),
      status(400),
    );
  });

  it("подтверждённая запись фиксирует формат и режим под блокировкой события", async () => {
    const event = await ctx.events.create(input(), alice);
    await ctx.persistence.participations.create({
      eventId: event.id,
      userId: bob.id,
      status: ParticipationStatus.Confirmed,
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
    });
    await assert.rejects(
      ctx.events.update(event.id, alice, 1, {
        registrationMode: RegistrationMode.Application,
      }),
      status(409),
    );
    await assert.rejects(
      ctx.events.update(event.id, alice, 1, {
        format: ActivityFormat.PlayerGame,
        minParticipants: 2,
        maxParticipants: 4,
      }),
      status(409),
    );
    const card = await ctx.events.publicCard(event.id);
    assert.equal(card.participantsCount, 1);
    assert.equal(card.version, 1);
  });

  it("два конкурентных PATCH одной версии дают один успех", async () => {
    const event = await ctx.events.create(input(), alice);
    const results = await Promise.allSettled([
      ctx.events.update(event.id, alice, 1, { title: "Первая правка" }),
      ctx.events.update(event.id, alice, 1, { title: "Вторая правка" }),
    ]);
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    const rejected = results.find((r) => r.status === "rejected");
    assert.ok(rejected?.status === "rejected" && status(412)(rejected.reason));
    const saved = (await ctx.events.list({}, alice.id)).items[0];
    assert.equal(saved.title, "Первая правка");
    assert.equal(saved.version, 2);
  });

  it("возвращает независимые копии и актуальные связи", async () => {
    const values = resolveEventValues(input(), ActivityFormat.OpenGroup);
    const event = await ctx.persistence.events.create(values, alice.id);
    values.startsAt.setFullYear(2000);
    event.title = "Подмена";
    event.sport.name = "Подмена";
    event.organizer.name = "Подмена";
    event.startsAt.setFullYear(2000);
    await ctx.persistence.sports.updateVersioned(1, 1, {
      name: "Новое название",
    });
    const stored = (
      await ctx.persistence.events.list({ page: 1, limit: 10 }, alice.id)
    ).items[0];
    assert.equal(stored.title, input().title);
    assert.equal(stored.startsAt.toISOString(), input().startsAt);
    assert.equal(stored.sport.name, "Новое название");
    assert.equal(stored.organizer.name, "alice");
  });

  it("сохраняет запись при исключении из callback и освобождает блокировку", async () => {
    const event = await ctx.events.create(input(), alice);
    await assert.rejects(
      ctx.persistence.events.mutate(event.id, alice.id, 1, (current) => {
        current.title = "Не сохранить";
        throw new Error("callback failed");
      }),
      /callback failed/,
    );
    const saved = await ctx.events.update(event.id, alice, 1, {
      title: "Сохранено",
    });
    assert.equal(saved.version, 2);
    assert.equal(saved.title, "Сохранено");
  });

  it("проверяет FK и запрещает удалять спорт даже после soft-delete события", async () => {
    const values = resolveEventValues(input(), ActivityFormat.OpenGroup);
    await assert.rejects(
      ctx.persistence.events.create({ ...values, sportId: 999 }, alice.id),
      status(409),
    );
    await assert.rejects(
      ctx.persistence.events.create(values, 999),
      status(409),
    );
    const event = await ctx.events.create(input(), alice);
    await assert.rejects(
      ctx.persistence.events.mutate(event.id, alice.id, 1, (current) => ({
        ...current,
        sportId: 999,
      })),
      status(409),
    );
    await ctx.events.cancel(event.id, alice, 1, {});
    await assert.rejects(
      ctx.persistence.sports.deleteVersioned(1, 1),
      status(409),
    );
    assert.equal(Number(Boolean(await ctx.persistence.sports.findById(1))), 1);
  });

  it("откатывает создание/изменение событий и других репозиториев вместе со счётчиком", async () => {
    const values = resolveEventValues(input(), ActivityFormat.OpenGroup);
    const event = await ctx.persistence.events.create(values, alice.id);
    await assert.rejects(
      ctx.persistence.transactions.run(async ({ events, sports }) => {
        await events.mutate(event.id, alice.id, 1, (current) => ({
          ...current,
          title: "Не сохранить",
        }));
        await events.create(values, alice.id);
        await sports.updateVersioned(1, 1, { name: "Не сохранить" });
        throw new Error("rollback");
      }),
      /rollback/,
    );
    assert.deepEqual(
      (await ctx.persistence.events.list({ page: 1, limit: 10 }, alice.id))
        .items,
      [event],
    );
    const created = await ctx.persistence.transactions.run(({ events }) =>
      events.create(values, alice.id),
    );
    assert.equal(created.id, event.id + 1);
  });
});
