import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { INestApplication, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { configureApp } from "../../app.setup";
import { AuthModule } from "../../auth/auth.module";
import { hashPassword } from "../../auth/crypto";
import { systemClock } from "../../common/clock";
import { EventStatus, RegistrationMode } from "../../events/activity-format";
import { EventsModule } from "../../events/events.module";
import { CreateEventDto } from "../../events/dto/event-input.dto";
import { ParticipationStatus } from "../../participations/participation-status.enum";
import { NotificationType } from "../../notifications/notification.entity";
import {
  NOTIFICATIONS_PORT,
  NotificationsPort,
} from "../../notifications/notifications.port";
import { SportTemplate, SportTemplateField } from "../../sports/sport-template";
import { TEST_AUTH_CONFIG, TEST_SPORTS } from "../../testing/fixtures";
import {
  createInMemoryPersistence,
  InMemoryPersistenceModule,
} from "../../testing/in-memory-persistence";
import { UserRole } from "../../users/user-role.enum";

function record(value: unknown): Record<string, unknown> {
  assert.ok(
    value !== null && typeof value === "object" && !Array.isArray(value),
  );
  return value as Record<string, unknown>;
}

describe("C6: правка мероприятия админом через HTTP без PostgreSQL", () => {
  const persistence = createInMemoryPersistence(systemClock);
  let app: INestApplication;
  let base: string;
  let owner: { id: number; token: string };
  let admin: { id: number; token: string };
  let organization: { id: number; token: string };
  let sequence = 0;

  async function call(
    method: string,
    path: string,
    token?: string,
    body?: unknown,
    version?: string,
  ) {
    const response = await fetch(`${base}/api/v1${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(version === undefined ? {} : { "if-match": version }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return {
      status: response.status,
      etag: response.headers.get("etag"),
      body: (await response.json()) as unknown,
    };
  }

  async function event(overrides: Partial<CreateEventDto> = {}) {
    const result = await call("POST", "/events", owner.token, {
      sportId: 1,
      title: "Встреча C6",
      description: "Бесплатная тренировка",
      location: "Парк",
      latitude: 55.75,
      longitude: 37.61,
      startsAt: new Date(Date.now() + 86400000).toISOString(),
      privateInfo: "Секретная ссылка участникам",
      ...overrides,
    });
    assert.equal(result.status, 201, JSON.stringify(result.body));
    return record(result.body);
  }

  async function participant(eventId: number, status: ParticipationStatus) {
    const user = await persistence.users.create({
      login: `c6.recipient.${++sequence}`,
      name: `Участник ${sequence}`,
      passwordHash: "unused-test-hash",
      role: UserRole.User,
    });
    await persistence.participations.create({
      eventId,
      userId: user.id,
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
    });
    return user.id;
  }

  function notifications(eventId: number) {
    return persistence.store.state.notifications.filter(
      (n) => n.payload?.eventId === eventId,
    );
  }

  before(async () => {
    persistence.store.seedSports(TEST_SPORTS);
    @Module({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          skipProcessEnv: true,
          load: [
            () => ({
              AUTH_JWT_SECRET: TEST_AUTH_CONFIG.jwtSecret,
              NODE_ENV: "test",
            }),
          ],
        }),
        InMemoryPersistenceModule.register(persistence),
        AuthModule,
        EventsModule,
      ],
    })
    class TestAppModule {}
    app = await NestFactory.create(TestAppModule, {
      logger: false,
      abortOnError: false,
    });
    configureApp(app);
    await app.listen(0, "127.0.0.1");
    base = await app.getUrl();
    const passwordHash = await hashPassword("password-123");
    async function account(role: UserRole) {
      const login = `c6.${role}`;
      const user = await persistence.users.create({
        login,
        name: login,
        passwordHash,
        role,
      });
      const result = await call("POST", "/login", undefined, {
        login,
        password: "password-123",
      });
      assert.equal(result.status, 200);
      return { id: user.id, token: String(record(result.body).access_token) };
    }
    owner = await account(UserRole.User);
    admin = await account(UserRole.Admin);
    organization = await account(UserRole.Organization);
  });

  after(async () => {
    await app?.close();
  });

  it("F-ADM5: считает снятые по времени модерации до пагинации и сохраняет границы периода", async () => {
    const from = "2026-10-18T12:00:00.000Z";
    const to = "2026-10-19T12:00:00.000Z";
    const included: number[] = [];
    for (const [status, moderatedAt, expected] of [
      [EventStatus.Unpublished, from, true],
      [EventStatus.Unpublished, "2026-10-19T11:59:59.999Z", true],
      [EventStatus.Unpublished, "2026-10-18T11:59:59.999Z", false],
      [EventStatus.Unpublished, to, false],
      [EventStatus.Unpublished, null, false],
      [EventStatus.Deleted, from, false],
      [EventStatus.Published, from, false],
    ] as const) {
      const created = await event();
      const id = Number(created.id);
      const stored = persistence.store.state.events.find(
        (item) => item.id === id,
      )!;
      stored.status = status;
      stored.moderatedAt = moderatedAt === null ? null : new Date(moderatedAt);
      if (expected) included.push(id);
    }
    const params = new URLSearchParams({
      status: "unpublished",
      moderatedFrom: from,
      moderatedTo: to,
      limit: "1",
    });
    const first = await call("GET", `/admin/events?${params}`, admin.token);
    assert.equal(first.status, 200, JSON.stringify(first.body));
    const page = record(first.body);
    assert.equal(page.total, 2);
    assert.equal(page.limit, 1);
    assert.equal((page.items as unknown[]).length, 1);
    const second = await call(
      "GET",
      `/admin/events?${params}&page=2`,
      admin.token,
    );
    assert.equal(record(second.body).total, 2);
    const ids = [
      ...(page.items as unknown[]),
      ...(record(second.body).items as unknown[]),
    ].map((item) => Number(record(item).id));
    assert.deepEqual(
      ids.sort((a, b) => a - b),
      included.sort((a, b) => a - b),
    );
    const offset = new URLSearchParams({
      status: "unpublished",
      moderatedFrom: "2026-10-18T15:00:00+03:00",
      moderatedTo: to,
      limit: "1",
    });
    assert.equal(
      record((await call("GET", `/admin/events?${offset}`, admin.token)).body)
        .total,
      2,
    );
    for (const token of [undefined, owner.token, organization.token]) {
      assert.equal(
        (await call("GET", `/admin/events?${params}`, token)).status,
        token ? 403 : 401,
      );
    }
  });

  it("сортирует октябрь, ноябрь и декабрь до пагинации, фильтрует дату начала и total", async () => {
    const ids: number[] = [];
    for (const startsAt of [
      "2026-10-21T10:00:00Z",
      "2026-12-21T10:00:00Z",
      "2026-11-21T10:00:00Z",
      "2026-11-21T10:00:00Z",
    ]) {
      const created = await event({ title: "Календарь C6" });
      const id = Number(created.id);
      persistence.store.state.events.find((item) => item.id === id)!.startsAt =
        new Date(startsAt);
      ids.push(id);
    }
    const params = new URLSearchParams({
      search: "Календарь C6",
      status: "published",
      sportId: "1",
      limit: "1",
      dateOrder: "asc",
    });
    const ascending: number[] = [];
    const descending: number[] = [];
    for (const order of ["asc", "desc"]) {
      params.set("dateOrder", order);
      for (let page = 1; page <= 4; page++) {
        params.set("page", String(page));
        const result = await call(
          "GET",
          `/admin/events?${params}`,
          admin.token,
        );
        assert.equal(result.status, 200, JSON.stringify(result.body));
        const body = record(result.body);
        assert.equal(body.total, 4);
        const items = body.items as Record<string, unknown>[];
        (order === "asc" ? ascending : descending).push(Number(items[0].id));
      }
    }
    assert.deepEqual(ascending, [ids[0], ids[2], ids[3], ids[1]]);
    assert.deepEqual(descending, [...ascending].reverse());
    params.set("page", "1");
    params.set("dateOrder", "asc");
    params.set("from", "2026-10-21T13:00:00+03:00");
    params.set("to", "2026-12-21T10:00:00Z");
    const filtered = await call("GET", `/admin/events?${params}`, admin.token);
    assert.equal(filtered.status, 200, JSON.stringify(filtered.body));
    assert.equal(record(filtered.body).total, 3);
    assert.equal(
      (record(filtered.body).items as Record<string, unknown>[])[0].id,
      ids[0],
    );
    params.delete("from");
    params.set("to", "2026-11-21T10:00:00Z");
    assert.equal(
      record((await call("GET", `/admin/events?${params}`, admin.token)).body)
        .total,
      1,
    );
    params.delete("to");
    params.set("from", "2026-12-21T10:00:00Z");
    assert.equal(
      record((await call("GET", `/admin/events?${params}`, admin.token)).body)
        .total,
      1,
    );
  });

  it("отклоняет неверный порядок, невозможные даты, даты без зоны и пустой период мероприятий", async () => {
    const invalidQueries: Record<string, string>[] = [
      { dateOrder: "random" },
      { from: "2026-02-30T12:00:00Z" },
      { to: "not-a-date" },
      { from: "2026-10-21T12:00:00" },
      { from: "2026-12-21T10:00:00Z", to: "2026-10-21T10:00:00Z" },
      { from: "2026-10-21T10:00:00Z", to: "2026-10-21T10:00:00Z" },
    ];
    for (const params of invalidQueries) {
      const result = await call(
        "GET",
        `/admin/events?${new URLSearchParams(params)}`,
        admin.token,
      );
      assert.equal(result.status, 400, JSON.stringify(result.body));
    }
  });

  it("F-ADM5: отклоняет некорректные даты, дату без зоны и обратный диапазон", async () => {
    const queries: Record<string, string>[] = [
      { moderatedFrom: "no-date" },
      { moderatedFrom: "2026-02-30T12:00:00Z" },
      { moderatedTo: "2026-10-19T12:00:00" },
      {
        moderatedFrom: "2026-10-20T12:00:00Z",
        moderatedTo: "2026-10-19T12:00:00Z",
      },
      {
        moderatedFrom: "2026-10-19T12:00:00Z",
        moderatedTo: "2026-10-19T12:00:00Z",
      },
    ];
    for (const query of queries) {
      const result = await call(
        "GET",
        `/admin/events?${new URLSearchParams(query)}`,
        admin.token,
      );
      assert.equal(result.status, 400, JSON.stringify(result.body));
    }
  });

  it("меняет время чужой встречи и уведомляет только автора, confirmed и pending", async () => {
    const created = await event();
    const id = Number(created.id);
    const confirmed = await participant(id, ParticipationStatus.Confirmed);
    const pending = await participant(id, ParticipationStatus.Pending);
    for (const status of [
      ParticipationStatus.Cancelled,
      ParticipationStatus.Rejected,
      ParticipationStatus.Removed,
      ParticipationStatus.Waitlisted,
    ])
      await participant(id, status);
    const startsAt = new Date(Date.now() + 172800000).toISOString();
    const result = await call(
      "PATCH",
      `/admin/events/${id}`,
      admin.token,
      { startsAt },
      '"1"',
    );
    assert.equal(result.status, 200, JSON.stringify(result.body));
    assert.equal(result.etag, '"2"');
    const updated = record(result.body);
    assert.equal(updated.startsAt, startsAt);
    assert.equal(updated.title, created.title);
    assert.equal(record(updated.organizer).id, owner.id);
    assert.equal(updated.participantsCount, 1);
    assert.equal(updated.pendingCount, 1);
    assert.equal(updated.moderatedBy, null);
    assert.equal(updated.moderationReason, null);
    assert.equal(updated.status, EventStatus.Published);
    assert.deepEqual(
      notifications(id)
        .map((n) => n.userId)
        .sort((a, b) => a - b),
      [owner.id, confirmed, pending],
    );
    for (const n of notifications(id)) {
      assert.equal(n.type, NotificationType.EventEditedByModerator);
      assert.equal(n.title, "Мероприятие изменено модератором");
      assert.equal(
        n.link,
        n.userId === owner.id ? `/my-events/${id}` : `/events/${id}`,
      );
      assert.deepEqual(n.payload, { eventId: id });
      assert.ok(!n.body.includes(String(created.privateInfo)));
    }
    assert.equal(
      record((await call("GET", `/events/${id}`)).body).startsAt,
      startsAt,
    );
    assert.equal(
      (
        await call(
          "PATCH",
          `/events/${id}`,
          admin.token,
          { title: "Нет доступа" },
          '"2"',
        )
      ).status,
      403,
    );
  });

  it("не допускает гостя, пользователя и организацию к административной правке", async () => {
    const id = Number((await event()).id);
    for (const [token, status] of [
      [undefined, 401],
      [owner.token, 403],
      [organization.token, 403],
    ] as const) {
      assert.equal(
        (
          await call(
            "PATCH",
            `/admin/events/${id}`,
            token,
            { title: "Изменено" },
            '"1"',
          )
        ).status,
        status,
      );
    }
    assert.equal((await persistence.events.findById(id))?.version, 1);
    assert.equal(notifications(id).length, 0);
  });

  it("проверяет If-Match, DTO и наличие события до изменения и уведомлений", async () => {
    const id = Number((await event()).id);
    for (const [body, version, status] of [
      [{ title: "Название" }, undefined, 428],
      [{ title: "Название" }, "1", 400],
      [{ title: "Название" }, '"2"', 412],
      [{}, '"1"', 400],
      [{ startsAt: "invalid" }, '"1"', 400],
      [{ priceMinor: 100 }, '"1"', 400],
    ] as const) {
      assert.equal(
        (await call("PATCH", `/admin/events/${id}`, admin.token, body, version))
          .status,
        status,
      );
    }
    assert.equal(
      (
        await call(
          "PATCH",
          "/admin/events/2147483647",
          admin.token,
          { title: "Название" },
          '"1"',
        )
      ).status,
      404,
    );
    assert.equal((await persistence.events.findById(id))?.version, 1);
    assert.equal(notifications(id).length, 0);
  });

  it("запрещает правку после начала и для отменённых, снятых и удалённых встреч", async () => {
    for (const status of [
      EventStatus.Published,
      EventStatus.Cancelled,
      EventStatus.Unpublished,
      EventStatus.Deleted,
    ]) {
      const id = Number((await event()).id);
      await persistence.events.mutate(id, owner.id, 1, (current) => ({
        ...current,
        status,
        ...(status === EventStatus.Published
          ? { startsAt: new Date(Date.now() - 1000) }
          : {}),
      }));
      const result = await call(
        "PATCH",
        `/admin/events/${id}`,
        admin.token,
        {
          title: "Исправлено",
          startsAt: new Date(Date.now() + 172800000).toISOString(),
        },
        '"2"',
      );
      assert.equal(result.status, 409);
      assert.equal((await persistence.events.findById(id))?.version, 2);
      assert.equal(notifications(id).length, 0);
    }
  });

  it("сохраняет закреплённые поля снимка шаблона и ограничения после подтверждения", async () => {
    await persistence.sports.updateVersioned(4, 1, {
      template: Object.assign(new SportTemplate(), {
        minAge: 16,
        lockedFields: [SportTemplateField.MinAge],
      }),
    });
    const lockedId = Number((await event({ sportId: 4 })).id);
    assert.equal(
      (
        await call(
          "PATCH",
          `/admin/events/${lockedId}`,
          admin.token,
          { minAge: 18 },
          '"1"',
        )
      ).status,
      400,
    );
    const id = Number((await event()).id);
    await participant(id, ParticipationStatus.Confirmed);
    assert.equal(
      (
        await call(
          "PATCH",
          `/admin/events/${id}`,
          admin.token,
          { registrationMode: RegistrationMode.Application },
          '"1"',
        )
      ).status,
      409,
    );
    for (const eventId of [id, lockedId]) {
      assert.equal((await persistence.events.findById(eventId))?.version, 1);
      assert.equal(notifications(eventId).length, 0);
    }
  });

  it("уведомляет все страницы подтверждённых и ожидающих без дублей", async () => {
    const id = Number((await event()).id);
    const expected = [owner.id];
    for (const status of [
      ParticipationStatus.Confirmed,
      ParticipationStatus.Pending,
    ]) {
      for (let i = 0; i < 101; i++)
        expected.push(await participant(id, status));
    }
    assert.equal(
      (
        await call(
          "PATCH",
          `/admin/events/${id}`,
          admin.token,
          { title: "Другое название" },
          '"1"',
        )
      ).status,
      200,
    );
    assert.deepEqual(
      notifications(id)
        .map((n) => n.userId)
        .sort((a, b) => a - b),
      expected,
    );
  });

  it("ошибка уведомления откатывает правку и уже созданные уведомления", async () => {
    const created = await event();
    const id = Number(created.id);
    await participant(id, ParticipationStatus.Pending);
    const port = app.get<NotificationsPort>(NOTIFICATIONS_PORT);
    const original = port.notify;
    let calls = 0;
    port.notify = async (tx, input) => {
      await original.call(port, tx, input);
      if (++calls === 2) throw new Error("C6 notification failure");
    };
    try {
      assert.equal(
        (
          await call(
            "PATCH",
            `/admin/events/${id}`,
            admin.token,
            { title: "Откатить" },
            '"1"',
          )
        ).status,
        500,
      );
    } finally {
      port.notify = original;
    }
    assert.equal(calls, 2);
    const saved = await persistence.events.findById(id);
    assert.equal(saved?.title, created.title);
    assert.equal(saved?.version, 1);
    assert.equal(notifications(id).length, 0);
  });

  it("две правки с одной версией не теряют изменения и не дублируют уведомления", async () => {
    const id = Number((await event()).id);
    const results = await Promise.all(
      ["Вариант один", "Вариант два"].map((title) =>
        call("PATCH", `/admin/events/${id}`, admin.token, { title }, '"1"'),
      ),
    );
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 412]);
    assert.equal(
      (await persistence.events.findById(id))?.title,
      record(results.find((r) => r.status === 200)?.body).title,
    );
    assert.equal(notifications(id).length, 1);
  });
});
