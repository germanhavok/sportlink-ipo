import assert from "node:assert/strict";
import { INestApplication, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { after, before, beforeEach, describe, it } from "node:test";
import { configureApp } from "../app.setup";
import { AuthModule } from "../auth/auth.module";
import { hashPassword } from "../auth/crypto";
import { systemClock } from "../common/clock";
import { EventStatus } from "../events/activity-format";
import { EventsModule } from "../events/events.module";
import { ProfilesModule } from "../profiles/profiles.module";
import { ParticipationsModule } from "../participations/participations.module";
import { TEST_AUTH_CONFIG, TEST_SPORTS } from "../testing/fixtures";
import {
  createInMemoryPersistence,
  InMemoryPersistenceModule,
} from "../testing/in-memory-persistence";
import { UserRole } from "../users/user-role.enum";
import { RecommendationsModule } from "./recommendations.module";

const FOOTBALL = 1;
const CHESS = 2;
const YOGA = 4;
const HOUR_MS = 60 * 60 * 1000;
const POINT = { lat: 55.75, lng: 37.61 };

interface Reason {
  code: string;
  text: string;
}
interface Recommendation {
  event: {
    id: number;
    title: string;
    participantsCount: number;
    distanceKm?: number | null;
  };
  score: number;
  reasons: Reason[];
  eligibilityWarnings?: string[];
}

/** Широта точки в `km` к северу от `POINT` (по меридиану, с точностью API — 6 знаков). */
function northKm(km: number): number {
  return Number((POINT.lat + (km / 6371) * (180 / Math.PI)).toFixed(6));
}

describe("E2.2: рекомендации и «Не подходит» через HTTP без PostgreSQL", () => {
  const persistence = createInMemoryPersistence(systemClock);
  persistence.store.seedSports(TEST_SPORTS);
  let app: INestApplication;
  let base: string;
  let owner: string;
  let anna: string;
  let annaId: number;
  let bob: string;
  let admin: string;

  async function call(
    method: string,
    path: string,
    token?: string,
    body?: unknown,
  ) {
    const response = await fetch(`${base}/api/v1${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const raw = await response.text();
    return {
      status: response.status,
      body: raw ? JSON.parse(raw) : undefined,
      cacheControl: response.headers.get("cache-control"),
    };
  }

  async function account(login: string, role = UserRole.User) {
    const user = await persistence.users.create({
      login,
      name: login,
      role,
      passwordHash: await hashPassword("password-123"),
    });
    const response = await call("POST", "/login", undefined, {
      login,
      password: "password-123",
    });
    assert.equal(response.status, 200, JSON.stringify(response.body));
    return { token: String(response.body.access_token), id: user.id };
  }

  async function event(
    title: string,
    km: number,
    overrides: Record<string, unknown> = {},
  ): Promise<number> {
    const response = await call("POST", "/events", owner, {
      sportId: FOOTBALL,
      title,
      description: "Встречаемся и играем",
      location: "Москва",
      latitude: northKm(km),
      longitude: POINT.lng,
      startsAt: new Date(Date.now() + 24 * HOUR_MS).toISOString(),
      beginnerFriendly: false,
      ...overrides,
    });
    assert.equal(response.status, 201, JSON.stringify(response.body));
    return Number(response.body.id);
  }

  async function recommendations(
    token?: string,
    query = `lat=${POINT.lat}&lng=${POINT.lng}`,
  ): Promise<Recommendation[]> {
    const response = await call(
      "GET",
      `/recommendations/events?${query}`,
      token,
    );
    assert.equal(response.status, 200, JSON.stringify(response.body));
    assert.equal(response.cacheControl, "private, no-store");
    assert.ok(Array.isArray(response.body));
    return response.body as Recommendation[];
  }

  function byTitle(list: Recommendation[], title: string) {
    return list.find((item) => item.event.title === title);
  }

  async function notInterested(eventId: number, reason: string) {
    const response = await call("POST", `/events/${eventId}/feedback`, anna, {
      type: "not_interested",
      reason,
    });
    assert.equal(response.status, 201, JSON.stringify(response.body));
    return response.body;
  }

  before(async () => {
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
        ProfilesModule,
        ParticipationsModule,
        RecommendationsModule,
      ],
    })
    class TestAppModule {}

    app = await NestFactory.create(TestAppModule, {
      logger: false,
      abortOnError: false,
    });
    configureApp(app);
    await app.listen(0, "127.0.0.1");
    base = (await app.getUrl()).replace("[::1]", "127.0.0.1");
    owner = (await account("owner.e22")).token;
    ({ token: anna, id: annaId } = await account("anna.e22"));
    bob = (await account("bob.e22")).token;
    admin = (await account("admin.e22", UserRole.Admin)).token;
  });

  beforeEach(() => {
    const state = persistence.store.state;
    state.events = [];
    state.participations = [];
    state.eventBans = [];
    state.eventFeedback = [];
    state.userSportInterests = [];
    state.userProfiles = [];
  });

  after(async () => {
    await app?.close();
  });

  it("гость получает холодный старт: «для новичков» и «скоро» выше, дальние скрыты", async () => {
    await event("Футбол для новичков", 2, { beginnerFriendly: true });
    await event("Шахматы через 5 дней", 1, {
      sportId: CHESS,
      startsAt: new Date(Date.now() + 5 * 24 * HOUR_MS).toISOString(),
    });
    await event("Футбол за городом", 40, { beginnerFriendly: true });

    const list = await recommendations();
    assert.deepEqual(
      list.map((item) => item.event.title),
      ["Футбол для новичков", "Шахматы через 5 дней"],
    );
    assert.deepEqual(list[0].reasons, [
      { code: "beginner", text: "Подходит новичкам" },
      { code: "soon", text: "Скоро" },
    ]);
    assert.deepEqual(list[1].reasons, []);
    assert.ok(list[0].score > list[1].score);
    assert.equal(list[0].event.participantsCount, 0);
  });

  it("принимает координаты браузера без ограничения точности", async () => {
    await event("Футбол в Красноярске", 0, {
      latitude: 55.994083,
      longitude: 92.797352,
    });

    const list = await recommendations(
      undefined,
      "limit=6&lat=55.99408315119676&lng=92.7973517667598",
    );
    assert.deepEqual(
      list.map((item) => item.event.title),
      ["Футбол в Красноярске"],
    );
  });

  it("отклоняет нечисловые, бесконечные и выходящие за диапазон координаты", async () => {
    for (const query of [
      "lat=NaN&lng=0",
      "lat=0&lng=abc",
      "lat=Infinity&lng=0",
      "lat=0&lng=-Infinity",
      "lat=90.0000001&lng=0",
      "lat=-90.0000001&lng=0",
      "lat=0&lng=180.0000001",
      "lat=0&lng=-180.0000001",
    ]) {
      const response = await call("GET", `/recommendations/events?${query}`);
      assert.equal(response.status, 400, query);
    }
  });

  it("без точки не подставляет Москву; одна координата — 400; limit больше 50 не ошибка", async () => {
    await event("Футбол в центре", 0, {
      latitude: 55.755826,
      longitude: 37.6173,
      beginnerFriendly: true,
    });
    await event("Далеко от Москвы", 3000, { beginnerFriendly: true });
    const list = await recommendations(undefined, "limit=100");
    assert.equal(list.length, 2);
    for (const item of list) {
      assert.equal(item.event.distanceKm, null);
      assert.ok(item.eligibilityWarnings?.includes("DISTANCE_UNCHECKED"));
      assert.ok(item.reasons.every((reason) => reason.code !== "distance"));
    }
    assert.equal(
      (await call("GET", "/recommendations/events?lat=55.7")).status,
      400,
    );
    assert.equal(
      (await call("GET", "/recommendations/events?limit=0")).status,
      400,
    );
  });

  it("возраст запроса валидируется и ограничивает выдачу на обеих границах", async () => {
    await event("От 20 до 30", 1, {
      minAge: 20,
      maxAge: 30,
      beginnerFriendly: true,
    });
    await call("PUT", `/me/sports/${FOOTBALL}`, anna, {
      level: "intermediate",
    });
    const point = `lat=${POINT.lat}&lng=${POINT.lng}`;
    for (const token of [undefined, anna]) {
      const unchecked = await recommendations(token, point);
      assert.ok(unchecked[0].eligibilityWarnings?.includes("AGE_UNCHECKED"));
      for (const age of [20, 30]) {
        const list = await recommendations(token, `${point}&age=${age}`);
        assert.equal(list.length, 1);
        assert.ok(!list[0].eligibilityWarnings?.includes("AGE_UNCHECKED"));
      }
      for (const age of [19, 31])
        assert.deepEqual(
          await recommendations(token, `${point}&age=${age}`),
          [],
        );
    }
    for (const age of ["16", "101", "20.5", "abc", "", "null"]) {
      assert.equal(
        (await call("GET", `/recommendations/events?age=${age}`)).status,
        400,
        age,
      );
    }
    for (const age of [17, 100])
      assert.equal(
        (await call("GET", `/recommendations/events?age=${age}`)).status,
        200,
      );
  });

  it("строгий радиус требует точку; предпочтительный допускает дальние события с предупреждением", async () => {
    await event("В 5 км", 5, { beginnerFriendly: true });
    await event("В 30 км", 30, { beginnerFriendly: true });
    const unknown = await event("Без координат", 1, { beginnerFriendly: true });
    const stored = persistence.store.state.events.find(
      (item) => item.id === unknown,
    )!;
    stored.latitude = null;
    stored.longitude = null;
    const point = `lat=${POINT.lat}&lng=${POINT.lng}`;
    for (const token of [undefined, anna]) {
      assert.equal(
        (await call("GET", "/recommendations/events?radiusMode=strict", token))
          .status,
        400,
      );
      assert.equal(
        (
          await call(
            "GET",
            `/recommendations/events?${point}&radiusMode=invalid`,
            token,
          )
        ).status,
        400,
      );
      const strict = await recommendations(token, `${point}&radiusMode=strict`);
      assert.deepEqual(
        strict.map((item) => item.event.title),
        ["В 5 км"],
      );
      const preferred = await recommendations(
        token,
        `${point}&radiusMode=preferred`,
      );
      assert.equal(preferred.length, 3);
      assert.ok(
        byTitle(preferred, "В 30 км")?.eligibilityWarnings?.includes(
          "OUTSIDE_PREFERRED_RADIUS",
        ),
      );
      assert.ok(
        byTitle(preferred, "Без координат")?.eligibilityWarnings?.includes(
          "DISTANCE_UNCHECKED",
        ),
      );
      assert.equal(byTitle(preferred, "Без координат")?.event.distanceKm, null);
      const legacy = await recommendations(token, point);
      assert.ok(!byTitle(legacy, "В 30 км"));
    }
  });

  it("участник с интересами: порядок и причины по 04", async () => {
    assert.equal(
      (
        await call("PUT", `/me/sports/${FOOTBALL}`, anna, {
          level: "intermediate",
          roleCodes: ["goalkeeper"],
        })
      ).status,
      200,
    );
    await event("Футбол с вратарём", 1, {
      levelMin: "intermediate",
      levelMax: "advanced",
      roles: [{ code: "goalkeeper", name: "Вратарь", defaultCount: 2 }],
    });
    await event("Футбол для опытных", 3, { levelMin: "advanced" });
    await event("Шахматы рядом", 1, { sportId: CHESS });
    await event("Йога для новичков", 1, {
      sportId: YOGA,
      beginnerFriendly: true,
    });

    const list = await recommendations(anna);
    assert.deepEqual(
      list.map((item) => [item.event.title, item.score]),
      [
        ["Футбол с вратарём", 83],
        ["Футбол для опытных", 53],
        ["Йога для новичков", 28],
      ],
    );
    assert.deepEqual(list[0].reasons, [
      { code: "sport", text: "Вы занимаетесь: Футбол" },
      { code: "level", text: "Ваш уровень: Любитель" },
      { code: "role", text: "Нужен вратарь — вы вратарь" },
    ]);
    assert.deepEqual(list[1].reasons, [
      { code: "sport", text: "Вы занимаетесь: Футбол" },
      { code: "distance", text: "3 км от вас" },
    ]);
    assert.deepEqual(list[2].reasons, [
      { code: "beginner", text: "Подходит новичкам" },
      { code: "distance", text: "1 км от вас" },
    ]);
  });

  it("записи и блокировка на мероприятии убирают его из подборки", async () => {
    await call("PUT", `/me/sports/${FOOTBALL}`, anna, {});
    const joined = await event("Уже записана", 1);
    const banned = await event("Заблокирована", 1);
    const open = await event("Свободно", 1);
    assert.equal(
      (await call("POST", `/events/${joined}/participation`, anna, {})).status,
      201,
    );
    persistence.store.state.eventBans.push({
      eventId: banned,
      userId: annaId,
      reason: null,
      createdAt: new Date(),
    } as (typeof persistence.store.state.eventBans)[number]);

    const list = await recommendations(anna);
    assert.deepEqual(
      list.map((item) => item.event.id),
      [open],
    );
  });

  it("«Не подходит» убирает мероприятие из следующей выдачи; повтор заменяет отзыв", async () => {
    await call("PUT", `/me/sports/${FOOTBALL}`, anna, {
      level: "intermediate",
    });
    const dismissed = await event("Не подходит", 1);
    const kept = await event("Подходит", 1);
    assert.equal((await recommendations(anna)).length, 2);

    const noReason = await call("POST", `/events/${dismissed}/feedback`, anna, {
      type: "not_interested",
    });
    assert.equal(noReason.status, 400, JSON.stringify(noReason.body));
    const first = await notInterested(dismissed, "other");
    assert.equal(first.eventId, dismissed);
    assert.equal(first.type, "not_interested");
    assert.equal(first.reason, "other");
    const again = await notInterested(dismissed, "bad_time");
    assert.equal(again.id, first.id);
    assert.equal(again.reason, "bad_time");
    assert.equal(persistence.store.state.eventFeedback.length, 1);

    assert.deepEqual(
      (await recommendations(anna)).map((item) => item.event.id),
      [kept],
    );
    assert.deepEqual(
      (await recommendations(bob)).map((item) => item.event.id).sort(),
      [dismissed, kept].sort(),
    );
  });

  it("один отказ «Не мой спорт» снижает вид спорта мягко, два свежих — обнуляют", async () => {
    await call("PUT", `/me/sports/${FOOTBALL}`, anna, {
      level: "intermediate",
    });
    const first = await event("Футбол 1", 3);
    const second = await event("Футбол 2", 3);
    await event("Футбол 3", 3);
    const before = await recommendations(anna);
    assert.deepEqual(
      before.map((item) => item.score),
      [65, 65, 65],
    );

    await notInterested(first, "not_my_sport");
    const softened = await recommendations(anna);
    assert.deepEqual(
      softened.map((item) => [item.event.title, item.score]),
      [
        ["Футбол 2", 46],
        ["Футбол 3", 46],
      ],
    );
    assert.equal(softened[0].reasons[0].code, "sport");

    await notInterested(second, "not_my_sport");
    assert.deepEqual(await recommendations(anna), []);
  });

  it("мои записи возвращают личную оценку, сохраняют повтор и смену ответа без срока давности", async () => {
    const id = await event("Оценённая встреча", 1);
    const unratedId = await event("Без оценки", 1);
    for (const eventId of [id, unratedId]) {
      assert.equal(
        (await call("POST", `/events/${eventId}/participation`, anna, {}))
          .status,
        201,
      );
    }
    assert.equal(
      (await call("POST", `/events/${id}/participation`, bob, {})).status,
      201,
    );
    await notInterested(id, "other");
    for (const stored of persistence.store.state.events) {
      stored.startsAt = new Date(Date.now() - 121 * 24 * HOUR_MS);
      stored.endsAt = new Date(Date.now() - 120 * 24 * HOUR_MS);
    }
    assert.equal(
      (await call("POST", `/events/${id}/feedback`, bob, { type: "liked" }))
        .status,
      201,
    );
    const initial = await call("GET", "/me/participations?scope=past", anna);
    assert.equal(initial.status, 200, JSON.stringify(initial.body));
    assert.equal(initial.body.total, 2);
    assert.ok(
      initial.body.items.every(
        (item: { rating: unknown }) => item.rating === null,
      ),
    );

    const first = await call("POST", `/events/${id}/feedback`, anna, {
      type: "disliked",
    });
    const repeated = await call("POST", `/events/${id}/feedback`, anna, {
      type: "disliked",
    });
    assert.equal(first.status, 201, JSON.stringify(first.body));
    assert.equal(repeated.status, 201, JSON.stringify(repeated.body));
    assert.equal(repeated.body.id, first.body.id);
    const negative = await call("GET", "/me/participations?scope=past", anna);
    assert.equal(
      negative.body.items.find(
        (item: { eventId: number }) => item.eventId === id,
      ).rating,
      "disliked",
    );

    assert.equal(
      (await call("POST", `/events/${id}/feedback`, anna, { type: "liked" }))
        .status,
      201,
    );
    const ratings = persistence.store.state.eventFeedback.filter(
      (item) => item.userId === annaId && item.type !== "not_interested",
    );
    assert.equal(ratings.length, 1);
    ratings[0].createdAt = new Date(Date.now() - 120 * 24 * HOUR_MS);
    const login = await call("POST", "/login", undefined, {
      login: "anna.e22",
      password: "password-123",
    });
    assert.equal(login.status, 200, JSON.stringify(login.body));
    const fresh = await call(
      "GET",
      "/me/participations?scope=past",
      String(login.body.access_token),
    );
    assert.equal(fresh.status, 200, JSON.stringify(fresh.body));
    assert.equal(
      fresh.body.items.find((item: { eventId: number }) => item.eventId === id)
        .rating,
      "liked",
    );
    assert.equal(
      fresh.body.items.find(
        (item: { eventId: number }) => item.eventId === unratedId,
      ).rating,
      null,
    );
    const other = await call("GET", "/me/participations?scope=past", bob);
    assert.equal(other.body.items[0].rating, "liked");
  });

  it("«Понравилось» — только после мероприятия, где участник был подтверждён", async () => {
    const id = await event("Оценка", 1);
    assert.equal(
      (await call("POST", `/events/${id}/participation`, anna, {})).status,
      201,
    );
    const early = await call("POST", `/events/${id}/feedback`, anna, {
      type: "liked",
    });
    assert.equal(early.status, 409, JSON.stringify(early.body));

    const stored = persistence.store.state.events.find((e) => e.id === id);
    assert.ok(stored);
    stored.startsAt = new Date(Date.now() - 3 * HOUR_MS);
    stored.endsAt = new Date(Date.now() - 2 * HOUR_MS);

    const withReason = await call("POST", `/events/${id}/feedback`, anna, {
      type: "liked",
      reason: "other",
    });
    assert.equal(withReason.status, 400, JSON.stringify(withReason.body));
    const stranger = await call("POST", `/events/${id}/feedback`, bob, {
      type: "liked",
    });
    assert.equal(stranger.status, 409, JSON.stringify(stranger.body));

    const liked = await call("POST", `/events/${id}/feedback`, anna, {
      type: "liked",
    });
    assert.equal(liked.status, 201, JSON.stringify(liked.body));
    assert.equal(liked.body.reason, null);
    const disliked = await call("POST", `/events/${id}/feedback`, anna, {
      type: "disliked",
    });
    assert.equal(disliked.status, 201, JSON.stringify(disliked.body));
    assert.deepEqual(
      persistence.store.state.eventFeedback.map((item) => item.type),
      ["disliked"],
    );
  });

  it("отзыв: только участник; снятое модератором и несуществующее — 404", async () => {
    const id = await event("Доступ", 1);
    const body = { type: "not_interested", reason: "too_far" };
    assert.equal(
      (await call("POST", `/events/${id}/feedback`, undefined, body)).status,
      401,
    );
    assert.equal(
      (await call("POST", `/events/${id}/feedback`, admin, body)).status,
      403,
    );
    assert.equal(
      (await call("POST", `/events/999999/feedback`, anna, body)).status,
      404,
    );
    const stored = persistence.store.state.events.find((e) => e.id === id);
    assert.ok(stored);
    stored.status = EventStatus.Unpublished;
    assert.equal(
      (await call("POST", `/events/${id}/feedback`, anna, body)).status,
      404,
    );
    assert.equal(
      (
        await call("POST", `/events/${id}/feedback`, anna, {
          type: "not_interested",
          reason: "nope",
        })
      ).status,
      400,
    );
  });
});
