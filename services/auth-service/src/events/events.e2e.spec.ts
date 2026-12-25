import assert from "node:assert/strict";
import { INestApplication, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { after, before, describe, it } from "node:test";
import { configureApp } from "../app.setup";
import { AdminModule } from "../admin/admin.module";
import { AuthModule } from "../auth/auth.module";
import { hashPassword } from "../auth/crypto";
import { systemClock } from "../common/clock";
import { OrganizationsModule } from "../organizations/organizations.module";
import { TEST_AUTH_CONFIG, TEST_SPORTS } from "../testing/fixtures";
import {
  createInMemoryPersistence,
  InMemoryPersistenceModule,
} from "../testing/in-memory-persistence";
import { UserRole } from "../users/user-role.enum";
import { ActivityFormat } from "./activity-format";
import { SkillLevel } from "../profiles/profile-enums";
import { SportTemplateField } from "../sports/sport-template";
import { EventsModule } from "./events.module";
import {
  NOTIFICATIONS_PORT,
  NotificationsPort,
} from "../notifications/notifications.port";

function record(value: unknown): Record<string, unknown> {
  assert.ok(
    value !== null && typeof value === "object" && !Array.isArray(value),
  );
  return value as Record<string, unknown>;
}
function items(value: unknown): Record<string, unknown>[] {
  const page = record(value);
  assert.ok(Array.isArray(page.items));
  return page.items.map(record);
}

describe("B1: опубликованные встречи через HTTP без PostgreSQL", () => {
  const persistence = createInMemoryPersistence(systemClock);
  let app: INestApplication;
  let base: string;
  let alice: string;
  let bob: string;
  let admin: string;
  let refresh: string;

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
    const raw = await response.text();
    const payload: unknown = raw ? JSON.parse(raw) : undefined;
    return {
      status: response.status,
      body: payload,
      etag: response.headers.get("etag"),
      cache: response.headers.get("cache-control"),
    };
  }
  const input = (overrides: Record<string, unknown> = {}) => ({
    sportId: 1,
    title: "Встреча 100%_\\",
    description: "Совместная тренировка",
    location: "Вход в парк",
    latitude: 55.75,
    longitude: 37.61,
    startsAt: new Date(Date.now() + 86400000).toISOString(),
    ...overrides,
  });
  async function register(login: string) {
    const response = await call("POST", "/register", undefined, {
      login,
      password: "password-123",
      name: login,
    });
    assert.equal(response.status, 201);
    return record(response.body);
  }
  async function create(
    overrides: Record<string, unknown> = {},
    actor = alice,
  ) {
    const response = await call("POST", "/events", actor, input(overrides));
    assert.equal(response.status, 201, JSON.stringify(response.body));
    assert.equal(response.etag, '"1"');
    assert.equal(record(response.body).status, "published");
    return Number(record(response.body).id);
  }
  before(async () => {
    persistence.store.seedSports(TEST_SPORTS);
    await persistence.users.create({
      login: "admin.b1",
      name: "Администратор",
      role: UserRole.Admin,
      passwordHash: await hashPassword("password-123"),
    });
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
        OrganizationsModule,
        AdminModule,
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
    const account = await register("alice.b1");
    alice = String(account.access_token);
    refresh = String(account.refresh_token);
    bob = String((await register("bob.b1")).access_token);
    admin = String(
      record(
        (
          await call("POST", "/login", undefined, {
            login: "admin.b1",
            password: "password-123",
          })
        ).body,
      ).access_token,
    );
  });
  after(async () => {
    await app?.close();
  });

  it("сценарий 1: публикация сразу, свой вариант нормализуется и доступен другому пользователю", async () => {
    const id = await create({ sportId: undefined, customSportName: "Падел" });
    const second = await create(
      { sportId: undefined, customSportName: " ПАДЕЛ  " },
      bob,
    );
    const card = await call("GET", `/events/${id}`, bob);
    assert.equal(card.status, 200);
    const sport = record(record(card.body).sport);
    assert.equal(sport.isAdminDefined, false);
    assert.equal(
      record((await call("GET", `/events/${second}`)).body).sportId,
      sport.id,
    );
    assert.equal(
      persistence.store.state.sports.filter((s) => s.normalizedName === "падел")
        .length,
      1,
    );
    assert.equal(
      record((await call("GET", `/events?sportId=${sport.id}`)).body).total,
      2,
    );
    assert.equal(record(card.body).registrationMode, "free");
    assert.equal(record(card.body).format, "open_group");
    assert.equal("priceMinor" in record(card.body), false);
    assert.equal("currency" in record(card.body), false);
    const bad = await call(
      "POST",
      "/events",
      alice,
      input({
        sportId: undefined,
        customSportName: "Не сохранить",
        startsAt: "2000-01-01T00:00:00Z",
      }),
    );
    assert.equal(bad.status, 400);
    assert.equal(
      persistence.store.state.sports.some(
        (s) => s.normalizedName === "не сохранить",
      ),
      false,
    );
  });

  it("сценарий 2: pending/отклонённой организации нельзя, approved публикует от своего имени", async () => {
    const registered = await call("POST", "/register/organization", undefined, {
      login: "org.b1",
      password: "password-123",
      name: "Организатор",
      organization: {
        name: "Клуб",
        description: "Спортивный клуб",
        sportIds: [1],
      },
    });
    assert.equal(registered.status, 201, JSON.stringify(registered.body));
    const token = String(record(registered.body).access_token);
    const profile = record(
      (await call("GET", "/organizations/me", token)).body,
    );
    const oid = Number(profile.id);
    assert.equal((await call("POST", "/events", token, input())).status, 403);
    assert.equal(
      (
        await call("POST", `/admin/organizations/${oid}/reject`, admin, {
          reason: "Уточните данные",
        })
      ).status,
      200,
    );
    assert.equal((await call("POST", "/events", token, input())).status, 403);
    assert.equal(
      (await call("POST", `/admin/organizations/${oid}/approve`, admin, {}))
        .status,
      200,
    );
    const id = await create({}, token);
    assert.deepEqual(
      record((await call("GET", `/events/${id}`)).body).organization,
      { id: oid, name: "Клуб", verified: true },
    );
    assert.equal(
      record((await call("GET", `/events?organizationId=${oid}`)).body).total,
      1,
    );
    assert.equal(
      items((await call("POST", "/events/query-own", token, {})).body)[0].id,
      id,
    );
    assert.equal((await call("POST", "/events", admin, input())).status, 403);
  });

  it("онлайн без координат; закрытые сведения только автору, JWT не подменяется гостем", async () => {
    const id = await create({
      locationType: "online",
      location: undefined,
      latitude: undefined,
      longitude: undefined,
      onlinePlatform: "Discord",
      privateInfo: "https://private.example/secret",
    });
    const guest = await call("GET", `/events/${id}`);
    assert.equal(record(guest.body).location, "Онлайн");
    assert.equal(record(guest.body).latitude, null);
    assert.equal(record(guest.body).privateInfo, null);
    assert.equal(
      record((await call("GET", `/events/${id}`, bob)).body).privateInfo,
      null,
    );
    const own = await call("GET", `/events/${id}`, alice);
    assert.equal(
      record(own.body).privateInfo,
      "https://private.example/secret",
    );
    assert.equal(own.cache, "private, no-store");
    assert.equal(
      JSON.stringify((await call("GET", "/events")).body).includes(
        "private.example",
      ),
      false,
    );
    assert.equal((await call("GET", `/events/${id}`, "bad-token")).status, 401);
    assert.equal((await call("GET", `/events/${id}`, refresh)).status, 401);
    for (const overrides of [
      { latitude: undefined },
      { longitude: 181 },
      { latitude: "55.7" },
      { locationType: "online" },
      { priceMinor: 0 },
      { currency: "RUB" },
      { allowLateJoin: "true" },
      { customSportName: "Другое" },
    ]) {
      assert.equal(
        (await call("POST", "/events", alice, input(overrides))).status,
        400,
      );
    }
  });

  it("PATCH и отмена защищены владельцем и ETag, отмена окончательна и идемпотентна", async () => {
    const id = await create();
    assert.equal(
      (await call("POST", `/events/${id}/participation`, bob, {})).status,
      201,
    );
    assert.equal(
      (await call("PATCH", `/events/${id}`, bob, { title: "Чужое" }, '"1"'))
        .status,
      403,
    );
    for (const [method, path, body] of [
      ["PATCH", `/events/${id}`, { title: "X" }],
      ["POST", `/events/${id}/cancel`, {}],
    ] as const) {
      for (const [version, expected] of [
        [undefined, 428],
        ["*", 400],
        ['W/"1"', 400],
        ['"1", "2"', 400],
        ['"9"', 412],
      ] as const) {
        assert.equal(
          (await call(method, path, alice, body, version)).status,
          expected,
        );
      }
    }
    assert.equal(
      (
        await call(
          "PATCH",
          `/events/${id}`,
          alice,
          { title: "Изменено" },
          '"1"',
        )
      ).etag,
      '"2"',
    );
    const cancelled = await call(
      "POST",
      `/events/${id}/cancel`,
      alice,
      { reason: "Дождь" },
      '"2"',
    );
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.etag, '"3"');
    assert.equal(record(cancelled.body).cancelReason, "Дождь");
    assert.equal(
      (await call("POST", `/events/${id}/cancel`, alice, {}, '"3"')).etag,
      '"3"',
    );
    assert.equal(
      persistence.store.state.notifications.filter(
        (n) => n.payload?.eventId === id && n.type === "event_cancelled",
      ).length,
      1,
    );
    assert.equal((await call("GET", `/events/${id}`)).status, 200);
    assert.equal(
      (await call("PATCH", `/events/${id}`, alice, { title: "Вернуть" }, '"3"'))
        .status,
      409,
    );
    for (const [method, path] of [
      ["POST", `/events/${id}/publish`],
      ["POST", `/events/${id}/unpublish`],
      ["DELETE", `/events/${id}`],
    ]) {
      assert.equal((await call(method, path, alice, {}, '"3"')).status, 404);
    }
    const own = await call("POST", "/events/query-own", alice, { id });
    assert.equal(items(own.body)[0].cancelReason, "Дождь");
    assert.equal(
      items((await call("POST", "/events/query-own", bob, { id })).body).length,
      0,
    );
  });

  it("после начала PATCH закрыт; поздний вход и архив вычисляются по времени", async () => {
    const id = await create({ allowLateJoin: true });
    const current = persistence.store.state.events.find((e) => e.id === id)!;
    current.startsAt = new Date(Date.now() - 1000);
    current.endsAt = new Date(Date.now() + 60000);
    assert.equal(
      record((await call("GET", `/events/${id}`)).body).joinState,
      "started_late_join_open",
    );
    assert.equal(
      (await call("PATCH", `/events/${id}`, alice, { title: "Поздно" }, '"1"'))
        .status,
      409,
    );
    const updated = persistence.store.state.events.find((e) => e.id === id)!;
    updated.endsAt = new Date(Date.now() - 1);
    assert.equal(
      record((await call("GET", `/events/${id}`)).body).joinState,
      "closed",
    );
    assert.ok(
      items((await call("GET", "/events?scope=past")).body).some(
        (e) => e.id === id,
      ),
    );
    assert.equal(
      items((await call("GET", "/events")).body).some((e) => e.id === id),
      false,
    );
  });

  it("B3: шаблон, закрепления, повтор и фильтры работают через HTTP", async () => {
    const { sport } = await persistence.sports.findOrCreateCatalog({
      name: "B3 игра",
      normalizedName: "b3 игра",
      createdByUserId: null,
      defaultFormat: ActivityFormat.PlayerGame,
      template: {
        minParticipants: 2,
        maxParticipants: 14,
        teamCount: 2,
        teamSize: 7,
        levelMin: SkillLevel.Intermediate,
        equipment: ["Бутсы"],
        minAge: 16,
        roles: [{ code: "goalkeeper", name: "Вратарь", defaultCount: 2 }],
        lockedFields: [SportTemplateField.MinAge],
      },
    });
    const response = await call(
      "POST",
      "/events",
      alice,
      input({ sportId: sport.id }),
    );
    assert.equal(response.status, 201, JSON.stringify(response.body));
    const event = record(response.body);
    assert.equal(event.teamCount, 2);
    assert.equal((event.teams as unknown[]).length, 2);
    assert.equal((event.roleSlots as unknown[]).length, 2);
    assert.equal(event.levelMin, "intermediate");
    const id = Number(event.id);
    assert.equal(
      (
        await call(
          "POST",
          "/events",
          alice,
          input({ sportId: sport.id, minAge: 15 }),
        )
      ).status,
      400,
    );
    assert.equal(
      (await call("PATCH", `/events/${id}`, alice, { minAge: 15 }, '"1"'))
        .status,
      400,
    );
    assert.equal(
      (
        await call(
          "PATCH",
          `/events/${id}`,
          alice,
          {
            equipment: ["Вода"],
            applicationQuestion: "Ваш опыт?",
            prizes: "Медаль",
            waitlistEnabled: true,
          },
          '"1"',
        )
      ).status,
      200,
    );
    assert.equal(
      (
        await call("POST", `/events/${id}/duplicate`, bob, {
          startsAt: new Date(Date.now() + 172800000).toISOString(),
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await call("POST", `/events/${id}/duplicate`, alice, {
          startsAt: "bad",
        })
      ).status,
      400,
    );
    const repeated = await call("POST", `/events/${id}/duplicate`, alice, {
      startsAt: new Date(Date.now() + 172800000).toISOString(),
    });
    assert.equal(repeated.status, 201, JSON.stringify(repeated.body));
    assert.equal(repeated.etag, '"1"');
    const copy = record(repeated.body);
    assert.equal(copy.seriesSourceEventId, id);
    assert.equal(copy.participantsCount, 0);
    assert.deepEqual(copy.equipment, ["Вода"]);
    const baseQuery = `/events?sportId=${sport.id}`;
    const nearby = await call(
      "GET",
      baseQuery +
        "&near=55.75,37.61&radiusKm=1&sort=distance&beginnerFriendly=true&hasSpots=true&level=intermediate",
    );
    assert.equal(nearby.status, 200, JSON.stringify(nearby.body));
    assert.equal(items(nearby.body).length, 2);
    assert.equal(items(nearby.body)[0].distanceKm, 0);
    assert.equal(
      items((await call("GET", baseQuery + "&level=beginner")).body).length,
      0,
    );
    for (const query of [
      "near=91,0",
      "near=x",
      "near=0,0&radiusKm=-1",
      "near=0,0&radiusKm=abc",
      "sort=distance",
      "hasSpots=maybe",
      "beginnerFriendly=1",
      "level=expert",
    ])
      assert.equal((await call("GET", "/events?" + query)).status, 400, query);
  });

  it("конкурентные PATCH не теряют изменения; валидация фильтров и сессий сохранена", async () => {
    const id = await create();
    const responses = await Promise.all(
      ["A", "B"].map((title) =>
        call("PATCH", `/events/${id}`, alice, { title }, '"1"'),
      ),
    );
    assert.deepEqual(responses.map((r) => r.status).sort(), [200, 412]);
    assert.equal(record((await call("GET", `/events/${id}`)).body).version, 2);
    assert.equal((await call("GET", "/events?unknown=true")).status, 400);
    assert.equal((await call("GET", "/events?limit=0")).status, 400);
    assert.equal((await call("GET", "/events?scope=bad")).status, 400);
    assert.equal((await call("GET", "/events/abc")).status, 404);
    for (const token of [undefined, refresh, `${alice}x`])
      assert.equal((await call("POST", "/events", token, input())).status, 401);
    const revoked = String((await register("revoked.b1")).access_token);
    assert.equal((await call("POST", "/logout", revoked, {})).status, 204);
    assert.equal((await call("GET", `/events/${id}`, revoked)).status, 401);
  });
  it("C2: сценарий 6 — снятие скрывает встречу, сохраняет историю и блокирует автора", async () => {
    const id = await create();
    assert.equal(
      (await call("POST", `/events/${id}/participation`, bob, {})).status,
      201,
    );
    const stored = persistence.store.state.events.find(
      (event) => event.id === id,
    )!;
    const comment = await persistence.comments.create({
      eventId: id,
      authorUserId: stored.organizerUserId,
      body: "Вопрос о встрече",
      parentId: null,
      createdAt: new Date(),
    });
    const moderator = (await persistence.users.findByLogin("admin.b1"))!;
    await persistence.comments.hide(
      comment.id,
      moderator.id,
      "Причина скрытия",
      new Date(),
    );
    const before = await call("GET", `/admin/events/${id}`, admin);
    assert.equal(before.status, 200);
    assert.equal(before.etag, '"1"');
    assert.equal(record(before.body).commentsCount, 1);
    assert.equal(record(before.body).participantsCount, 1);
    assert.equal(record(record(before.body).organizer).login, "alice.b1");
    assert.equal(JSON.stringify(before.body).includes("passwordHash"), false);
    const response = await call(
      "POST",
      `/admin/events/${id}/unpublish`,
      admin,
      { reason: "  Нарушение правил встречи  " },
    );
    assert.equal(response.status, 200, JSON.stringify(response.body));
    assert.equal(response.etag, '"2"');
    const card = record(response.body);
    assert.equal(card.status, "unpublished");
    assert.equal(card.moderationReason, "Нарушение правил встречи");
    assert.ok(card.moderatedAt);
    assert.equal(record(card.moderatedBy).id, moderator.id);
    assert.equal(
      persistence.store.state.events.find((event) => event.id === id)!
        .moderatedByUserId,
      moderator.id,
    );
    assert.equal(
      items((await call("GET", "/events")).body).some(
        (event) => event.id === id,
      ),
      false,
    );
    assert.equal((await call("GET", `/events/${id}`)).status, 404);
    assert.equal((await call("GET", `/events/${id}`, alice)).status, 404);
    assert.equal(
      (await call("POST", `/events/${id}/participation`, bob, {})).status,
      404,
    );
    const own = items(
      (await call("POST", "/events/query-own", alice, { id })).body,
    )[0];
    assert.equal(own.status, "unpublished");
    assert.equal(own.moderationReason, card.moderationReason);
    const participation = items(
      (await call("GET", "/me/participations", bob)).body,
    ).find((item) => record(item.event).id === id)!;
    assert.equal(
      record(participation.event).moderationReason,
      card.moderationReason,
    );
    for (const [method, path, body] of [
      ["PATCH", `/events/${id}`, { title: "Вернуть встречу" }],
      ["POST", `/events/${id}/cancel`, {}],
    ] as const) {
      const rejected = await call(method, path, alice, body, '"2"');
      assert.equal(rejected.status, 409);
      assert.equal(
        record(rejected.body).message,
        "Мероприятие снято модератором",
      );
    }
    assert.equal(
      (
        await call("POST", `/admin/events/${id}/unpublish`, admin, {
          reason: "Повторное снятие",
        })
      ).status,
      409,
    );
    assert.equal(
      persistence.store.state.notifications.filter(
        (value) =>
          value.payload?.eventId === id && value.type === "event_moderated",
      ).length,
      2,
    );
  });

  it("C2: удаление мягкое, окончательное и доступно для всех живых статусов", async () => {
    for (const initial of ["published", "cancelled", "unpublished"] as const) {
      const id = await create();
      if (initial === "cancelled")
        assert.equal(
          (await call("POST", `/events/${id}/cancel`, alice, {}, '"1"')).status,
          200,
        );
      if (initial === "unpublished")
        assert.equal(
          (
            await call("POST", `/admin/events/${id}/unpublish`, admin, {
              reason: "Нарушение правил",
            })
          ).status,
          200,
        );
      const removed = await call("POST", `/admin/events/${id}/remove`, admin, {
        reason: "Удалено модератором",
      });
      assert.equal(removed.status, 200);
      assert.equal(record(removed.body).status, "deleted");
      const version = String(removed.etag);
      assert.ok(
        persistence.store.state.events.some((event) => event.id === id),
      );
      assert.equal((await call("GET", `/events/${id}`)).status, 404);
      assert.equal(
        (await call("POST", `/events/${id}/participation`, bob, {})).status,
        404,
      );
      assert.equal(
        (
          await call("POST", `/admin/events/${id}/remove`, admin, {
            reason: "Повторное удаление",
          })
        ).status,
        409,
      );
      assert.equal(
        (
          await call("POST", `/admin/events/${id}/unpublish`, admin, {
            reason: "Повторное снятие",
          })
        ).status,
        409,
      );
      assert.equal(
        (
          await call(
            "PATCH",
            `/events/${id}`,
            alice,
            { title: "Вернуть" },
            version,
          )
        ).status,
        409,
      );
      assert.equal(
        (await call("POST", `/events/${id}/cancel`, alice, {}, version)).status,
        409,
      );
      assert.equal(
        record((await call("GET", `/admin/events/${id}`, admin)).body).version,
        Number(JSON.parse(version)),
      );
    }
  });

  it("C2: права, валидация причины и отсутствующие встречи", async () => {
    const id = await create();
    for (const [method, path] of [
      ["GET", "/admin/events"],
      ["GET", `/admin/events/${id}`],
      ["POST", `/admin/events/${id}/unpublish`],
      ["POST", `/admin/events/${id}/remove`],
    ]) {
      assert.equal(
        (
          await call(
            method,
            path,
            undefined,
            method === "POST" ? { reason: "Нарушение правил" } : undefined,
          )
        ).status,
        401,
      );
      assert.equal(
        (
          await call(
            method,
            path,
            alice,
            method === "POST" ? { reason: "Нарушение правил" } : undefined,
          )
        ).status,
        403,
      );
    }
    for (const action of ["unpublish", "remove"]) {
      for (const body of [
        {},
        { reason: "мало" },
        { reason: "     " },
        { reason: "a".repeat(1001) },
        { reason: null },
        { reason: 12345 },
        { reason: "Причина", status: "published" },
      ])
        assert.equal(
          (await call("POST", `/admin/events/${id}/${action}`, admin, body))
            .status,
          400,
        );
      assert.equal(
        (
          await call("POST", `/admin/events/2147483647/${action}`, admin, {
            reason: "Нарушение правил",
          })
        ).status,
        404,
      );
    }
    assert.equal(
      (await call("GET", "/admin/events/2147483647", admin)).status,
      404,
    );
    assert.equal(
      (await call("GET", "/admin/events/bad-id", admin)).status,
      404,
    );
    assert.equal(record((await call("GET", `/events/${id}`)).body).version, 1);
    assert.equal(
      (
        await call("POST", `/admin/events/${id}/unpublish`, admin, {
          reason: "a".repeat(1000),
        })
      ).status,
      200,
    );
  });

  it("C2: административный поиск включает архив, фильтрует и сортирует новые первыми", async () => {
    const title = "C2 фильтры 100%_\\";
    const first = await create({ title });
    const second = await create({ title }, bob);
    const archived = persistence.store.state.events.find(
      (event) => event.id === first,
    )!;
    archived.startsAt = new Date("2000-01-01T10:00:00Z");
    const pending = await call(
      "POST",
      `/admin/events/${second}/unpublish`,
      admin,
      { reason: "Нарушение правил" },
    );
    assert.equal(pending.status, 200);
    const query = `search=${encodeURIComponent(title)}`;
    const all = await call("GET", `/admin/events?${query}`, admin);
    assert.deepEqual(
      items(all.body).map((event) => event.id),
      [second, first],
    );
    const filtered = await call(
      "GET",
      `/admin/events?${query}&status=published&sportId=1&organizerUserId=${archived.organizerUserId}`,
      admin,
    );
    assert.deepEqual(
      items(filtered.body).map((event) => event.id),
      [first],
    );
    const paged = await call(
      "GET",
      `/admin/events?${query}&limit=1&page=2`,
      admin,
    );
    assert.equal(record(paged.body).total, 2);
    assert.deepEqual(
      items(paged.body).map((event) => event.id),
      [first],
    );
    assert.equal(
      record(
        (
          await call(
            "GET",
            `/admin/events?${query}&organizationId=2147483647`,
            admin,
          )
        ).body,
      ).total,
      0,
    );
    for (const query of [
      "status=wrong",
      "sportId=0",
      "organizerUserId=bad",
      "organizationId=-1",
      "page=0",
      "limit=101",
      "unknown=true",
    ])
      assert.equal(
        (await call("GET", `/admin/events?${query}`, admin)).status,
        400,
      );
    assert.equal((await call("GET", "/events?status=unpublished")).status, 400);
  });

  it("C2: администратор видит заявки и организацию без приватной ссылки", async () => {
    const id = await create({
      registrationMode: "application",
      locationType: "online",
      location: undefined,
      latitude: undefined,
      longitude: undefined,
      onlinePlatform: "Discord",
      privateInfo: "https://private.example/c2",
    });
    assert.equal(
      (await call("POST", `/events/${id}/participation`, bob, {})).status,
      201,
    );
    const card = record((await call("GET", `/admin/events/${id}`, admin)).body);
    assert.equal(card.participantsCount, 0);
    assert.equal(card.pendingCount, 1);
    assert.equal(card.privateInfo, null);
    const registered = await call("POST", "/register/organization", undefined, {
      login: "org.c2",
      password: "password-123",
      name: "Организация C2",
      organization: {
        name: "Клуб C2",
        description: "Бесплатные встречи",
        sportIds: [1],
      },
    });
    assert.equal(registered.status, 201, JSON.stringify(registered.body));
    const token = String(record(registered.body).access_token);
    const organization = record(
      (await call("GET", "/organizations/me", token)).body,
    );
    assert.equal(
      (
        await call(
          "POST",
          `/admin/organizations/${organization.id}/approve`,
          admin,
          {},
        )
      ).status,
      200,
    );
    const orgEvent = await create({}, token);
    const result = await call(
      "GET",
      `/admin/events?organizationId=${organization.id}`,
      admin,
    );
    const event = items(result.body).find((item) => item.id === orgEvent)!;
    assert.equal(record(event.organization).status, "approved");
    assert.equal(record(event.organization).id, organization.id);
    assert.equal(
      (
        await call("POST", `/admin/events/${orgEvent}/remove`, token, {
          reason: "Нарушение правил",
        })
      ).status,
      403,
    );
    assert.equal((await call("GET", "/admin/events", token)).status, 403);
  });

  it("C4.1: снятие и удаление уведомляют автора, confirmed и pending без дублей и самого модератора", async () => {
    for (const action of ["unpublish", "remove"]) {
      const id = await create({ registrationMode: "application" });
      const joined = await call("POST", `/events/${id}/participation`, bob, {});
      const pid = Number(record(joined.body).id);
      await call(
        "POST",
        `/events/${id}/participations/${pid}/approve`,
        alice,
        {},
      );
      const pendingAccount = await register(`pending.c41.${id}`);
      const pendingToken = String(pendingAccount.access_token);
      const pending = await call(
        "POST",
        `/events/${id}/participation`,
        pendingToken,
        {},
      );
      const pendingId = (await persistence.participations.findById(
        Number(record(pending.body).id),
      ))!.userId;
      const sample = (await persistence.participations.findById(pid))!;
      const organizerId = (await persistence.events.findById(id))!
        .organizerUserId;
      const moderatorId = (await persistence.users.findByLogin("admin.b1"))!.id;
      for (const userId of [organizerId, moderatorId])
        await persistence.participations.create({ ...sample, userId });
      const reason = "Нарушение правил встречи";
      assert.equal(
        (await call("POST", `/admin/events/${id}/${action}`, bob, { reason }))
          .status,
        403,
      );
      assert.equal(
        persistence.store.state.notifications.filter(
          (n) => n.payload?.eventId === id && n.type === "event_moderated",
        ).length,
        0,
      );
      assert.equal(
        (await call("POST", `/admin/events/${id}/${action}`, admin, { reason }))
          .status,
        200,
      );
      const rows = persistence.store.state.notifications.filter(
        (n) => n.payload?.eventId === id && n.type === "event_moderated",
      );
      assert.deepEqual(
        rows.map((n) => n.userId).sort((a, b) => a - b),
        [organizerId, sample.userId, pendingId].sort((a, b) => a - b),
      );
      for (const row of rows) {
        assert.equal(
          row.link,
          row.userId === organizerId ? `/my-events/${id}` : `/events/${id}`,
        );
        assert.match(row.body, /Нарушение правил встречи/);
        assert.equal(
          row.title,
          action === "remove" ? "Мероприятие удалено" : "Мероприятие снято",
        );
        assert.deepEqual(row.payload, { eventId: id });
      }
      assert.equal(
        (await call("POST", `/admin/events/${id}/${action}`, admin, { reason }))
          .status,
        409,
      );
      assert.equal(
        persistence.store.state.notifications.filter(
          (n) => n.payload?.eventId === id && n.type === "event_moderated",
        ).length,
        rows.length,
      );
    }
  });

  it("C4.1: сбой рассылки участникам откатывает модерацию и уже созданное уведомление автору", async () => {
    for (const action of ["unpublish", "remove"]) {
      const id = await create();
      await call("POST", `/events/${id}/participation`, bob, {});
      const before = await persistence.events.findById(id);
      const notificationsBefore = structuredClone(
        persistence.store.state.notifications,
      );
      const port = app.get<NotificationsPort>(NOTIFICATIONS_PORT);
      const notify = port.notify;
      let calls = 0;
      port.notify = async (tx, input) => {
        await notify.call(port, tx, input);
        calls += 1;
        if (calls === 2) throw new Error("Ошибка рассылки участникам");
      };
      try {
        assert.equal(
          (
            await call("POST", `/admin/events/${id}/${action}`, admin, {
              reason: "Нарушение правил",
            })
          ).status,
          500,
        );
        assert.equal(calls, 2);
        assert.deepEqual(await persistence.events.findById(id), before);
        assert.deepEqual(
          persistence.store.state.notifications,
          notificationsBefore,
        );
      } finally {
        port.notify = notify;
      }
    }
  });

  it("C2: параллельное снятие даёт один успех и одно уведомление", async () => {
    const id = await create();
    const responses = await Promise.all(
      [1, 2].map(() =>
        call("POST", `/admin/events/${id}/unpublish`, admin, {
          reason: "Нарушение правил",
        }),
      ),
    );
    assert.deepEqual(
      responses.map((response) => response.status).sort(),
      [200, 409],
    );
    assert.equal(
      record((await call("GET", `/admin/events/${id}`, admin)).body).version,
      2,
    );
    assert.equal(
      persistence.store.state.notifications.filter(
        (value) =>
          value.payload?.eventId === id && value.type === "event_moderated",
      ).length,
      1,
    );
  });
  it("словарь специальных групп: права, архив, одна группа события и строгий поиск", async () => {
    assert.equal(
      (
        await call("POST", "/admin/special-groups", undefined, {
          name: "Тест 65+",
        })
      ).status,
      401,
    );
    assert.equal(
      (await call("POST", "/admin/special-groups", alice, { name: "Тест 65+" }))
        .status,
      403,
    );
    const created = await call("POST", "/admin/special-groups", admin, {
      name: "Тест 65+",
      description: "Адаптация",
      sortOrder: 10,
    });
    assert.equal(created.status, 201);
    const group = record(created.body);
    assert.equal(
      (await call("POST", "/admin/special-groups", admin, { name: "тест 65+" }))
        .status,
      409,
    );
    assert.equal(
      (await call("DELETE", `/admin/special-groups/${group.id}`, admin)).status,
      404,
    );
    assert.equal(
      (
        await call(
          "POST",
          "/events",
          alice,
          input({ specialGroupId: [group.id] }),
        )
      ).status,
      400,
    );
    const eventResponse = await call(
      "POST",
      "/events",
      alice,
      input({ specialGroupId: group.id, title: "Адаптированная прогулка" }),
    );
    assert.equal(eventResponse.status, 201);
    const event = record(eventResponse.body);
    assert.equal(record(event.specialGroup).name, group.name);
    const filtered = await call(
      "GET",
      `/events?specialGroupId=${group.id}&search=Адаптированная`,
    );
    assert.equal(record(filtered.body).total, 1);
    assert.equal((await call("GET", "/events?specialGroupId=0")).status, 400);
    assert.equal(
      (
        await call("PATCH", `/admin/special-groups/${group.id}`, admin, {
          isArchived: true,
        })
      ).status,
      200,
    );
    const publicList = await call("GET", "/special-groups");
    assert.equal(publicList.status, 200);
    assert.ok(Array.isArray(publicList.body));
    assert.ok(
      !publicList.body.some((g: Record<string, unknown>) => g.id === group.id),
    );
    const adminList = await call("GET", "/admin/special-groups", admin);
    assert.equal(adminList.status, 200);
    assert.ok(
      Array.isArray(adminList.body) &&
        adminList.body.some(
          (g: Record<string, unknown>) => g.id === group.id && g.isArchived,
        ),
    );
    const card = await call("GET", `/events/${event.id}`);
    assert.equal(record(record(card.body).specialGroup).isArchived, true);
    const kept = await call(
      "PATCH",
      `/events/${event.id}`,
      alice,
      { specialGroupId: group.id },
      eventResponse.etag!,
    );
    assert.equal(kept.status, 200);
    assert.equal(
      (
        await call(
          "POST",
          "/events",
          alice,
          input({ specialGroupId: group.id }),
        )
      ).status,
      400,
    );
    const cleared = await call(
      "PATCH",
      `/events/${event.id}`,
      alice,
      { specialGroupId: null },
      kept.etag!,
    );
    assert.equal(cleared.status, 200);
    assert.equal(record(cleared.body).specialGroup, null);
  });
});
