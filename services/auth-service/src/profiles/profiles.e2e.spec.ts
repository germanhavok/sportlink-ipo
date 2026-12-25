import { SocialModule } from "../social/social.module";
import assert from "node:assert/strict";
import { INestApplication, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { after, before, describe, it } from "node:test";
import { configureApp } from "../app.setup";
import { AuthModule } from "../auth/auth.module";
import { systemClock } from "../common/clock";
import { TEST_AUTH_CONFIG, TEST_SPORTS } from "../testing/fixtures";
import {
  createInMemoryPersistence,
  InMemoryPersistence,
  InMemoryPersistenceModule,
} from "../testing/in-memory-persistence";
import { ProfilesModule } from "./profiles.module";

const ADMIN = { login: "root.profiles", password: "admin-pass-123" };

/** Пресеты чипов из 02, раздел 1.1. */
const WEEKEND_MORNING = [
  { from: 7560, to: 7920 },
  { from: 9000, to: 9360 },
];
const WEEKDAY_EVENING = [
  { from: 1020, to: 1380 },
  { from: 2460, to: 2820 },
  { from: 3900, to: 4260 },
  { from: 5340, to: 5700 },
  { from: 6780, to: 7140 },
];

interface JsonResponse {
  status: number;
  body: any;
}

describe("Profile HTTP без PostgreSQL", () => {
  let app: INestApplication;
  let base: string;
  let persistence: InMemoryPersistence;

  async function call(
    method: string,
    path: string,
    token?: string,
    body?: unknown,
  ): Promise<JsonResponse> {
    const response = await fetch(`${base}/api/v1${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const raw = await response.text();
    return { status: response.status, body: raw ? JSON.parse(raw) : undefined };
  }

  function assertError(response: JsonResponse, status: number): void {
    assert.equal(response.status, status, JSON.stringify(response.body));
    assert.equal(response.body.statusCode, status);
    assert.equal(typeof response.body.message, "string");
  }

  async function registerUser(login: string): Promise<string> {
    const response = await call("POST", "/register", undefined, {
      login,
      password: "password-123",
      name: login,
    });
    assert.equal(response.status, 201, JSON.stringify(response.body));
    return String(response.body.access_token);
  }

  before(async () => {
    persistence = createInMemoryPersistence(systemClock);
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
              ADMIN_LOGIN: ADMIN.login,
              ADMIN_PASSWORD: ADMIN.password,
              NODE_ENV: "test",
            }),
          ],
        }),
        InMemoryPersistenceModule.register(persistence),
        AuthModule,
        ProfilesModule,
        SocialModule,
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
  });

  after(async () => {
    await app?.close();
  });

  it("новый участник получает профиль по умолчанию без записи в БД", async () => {
    const token = await registerUser("anna.profile");
    const response = await call("GET", "/me/profile", token);
    assert.equal(response.status, 200, JSON.stringify(response.body));
    assert.deepEqual(response.body, {
      isPublic: false,
      preferredSpecialGroupIds: [],
      searchRadiusKm: 10,
      preferredTimeRanges: [],
      onboardingCompleted: false,
      onboardingCompletedAt: null,
      eventReminder24hEnabled: true,
      eventReminder1hEnabled: true,
      interests: [],
      missingSteps: ["sports", "times", "radius", "level"],
      completeness: 0,
    });
    assert.equal(persistence.store.state.userProfiles.length, 0);
  });

  it("публичность включается явно; гостям доступно только имя, отключение закрывает профиль", async () => {
    const token = await registerUser("public.profile.test");
    const me = await call("GET", "/me", token);
    const id = me.body.id;
    assertError(await call("GET", `/authors/${id}`), 404);
    assertError(
      await call("PATCH", "/me/profile", token, { isPublic: "true" }),
      400,
    );
    const enabled = await call("PATCH", "/me/profile", token, {
      isPublic: true,
    });
    assert.equal(enabled.status, 200);
    assert.equal(enabled.body.isPublic, true);
    const publicProfile = await call("GET", `/authors/${id}`);
    assert.equal(publicProfile.status, 200);
    assert.deepEqual(Object.keys(publicProfile.body).sort(), [
      "id",
      "kind",
      "name",
      "organizationId",
      "profileUrl",
    ]);
    assert.equal(
      (await call("GET", "/authors")).body.items.some(
        (a: { id: number }) => a.id === id,
      ),
      true,
    );
    await call("PATCH", "/me/profile", token, { searchRadiusKm: 15 });
    assert.equal((await call("GET", "/me/profile", token)).body.isPublic, true);
    await call("PATCH", "/me/profile", token, { isPublic: false });
    assertError(await call("GET", `/authors/${id}`), 404);
    assert.equal(
      (await call("GET", "/authors")).body.items.some(
        (a: { id: number }) => a.id === id,
      ),
      false,
    );
  });

  it("адаптация: приватное множественное предпочтение, архивирование и валидация", async () => {
    const group = await persistence.specialGroups.create({
      name: "Тест адаптации",
      description: "",
      sortOrder: 1,
    });
    const another = await persistence.specialGroups.create({
      name: "Другой тест адаптации",
      description: "",
      sortOrder: 2,
    });
    const token = await registerUser("special.groups.profile");
    const otherToken = await registerUser("special.groups.other");
    const me = await call("GET", "/me", token);
    const saved = await call("PATCH", "/me/profile", token, {
      isPublic: true,
      preferredSpecialGroupIds: [group.id, another.id],
    });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    assert.deepEqual(saved.body.preferredSpecialGroupIds, [
      group.id,
      another.id,
    ]);
    assert.equal(saved.body.completeness, 0);
    assert.deepEqual(
      (await call("GET", "/me/profile", otherToken)).body
        .preferredSpecialGroupIds,
      [],
    );
    for (const response of [
      await call("GET", `/authors/${me.body.id}`),
      await call("GET", "/authors"),
      await call("GET", "/me", token),
    ]) {
      assert.equal(
        JSON.stringify(response.body).includes("preferredSpecialGroupIds"),
        false,
      );
    }
    const stored = persistence.store.state.specialGroups.find(
      (item) => item.id === group.id,
    )!;
    stored.isArchived = true;
    assert.equal(
      (
        await call("PATCH", "/me/profile", token, {
          preferredSpecialGroupIds: [group.id],
        })
      ).status,
      200,
    );
    assertError(
      await call("PATCH", "/me/profile", otherToken, {
        preferredSpecialGroupIds: [group.id],
      }),
      400,
    );
    assert.deepEqual(
      (await call("PATCH", "/me/profile", token, { searchRadiusKm: 15 })).body
        .preferredSpecialGroupIds,
      [group.id],
    );
    for (const ids of [
      null,
      1,
      "1",
      [0],
      [-1],
      [1.5],
      ["1"],
      [true],
      [another.id, another.id],
      [999999],
      Array(101).fill(another.id),
    ]) {
      assertError(
        await call("PATCH", "/me/profile", token, {
          preferredSpecialGroupIds: ids,
        }),
        400,
      );
    }
    const cleared = await call("PATCH", "/me/profile", token, {
      preferredSpecialGroupIds: [],
    });
    assert.deepEqual(cleared.body.preferredSpecialGroupIds, []);
    assertError(
      await call("PATCH", "/me/profile", token, {
        preferredSpecialGroupIds: [group.id],
      }),
      400,
    );
  });

  it("PATCH меняет только переданные поля и считает заполненность", async () => {
    const token = await registerUser("boris.profile");

    const times = await call("PATCH", "/me/profile", token, {
      preferredTimeRanges: [...WEEKDAY_EVENING, ...WEEKEND_MORNING],
    });
    assert.equal(times.status, 200, JSON.stringify(times.body));
    assert.deepEqual(times.body.preferredTimeRanges, [
      ...WEEKDAY_EVENING,
      ...WEEKEND_MORNING,
    ]);
    assert.equal(times.body.searchRadiusKm, 10);
    assert.deepEqual(times.body.missingSteps, ["sports", "radius", "level"]);
    assert.equal(times.body.completeness, 25);

    const radius = await call("PATCH", "/me/profile", token, {
      searchRadiusKm: 5,
    });
    assert.equal(radius.status, 200);
    assert.equal(radius.body.searchRadiusKm, 5);
    assert.equal(radius.body.preferredTimeRanges.length, 7);
    assert.deepEqual(radius.body.missingSteps, ["sports", "level"]);
    assert.equal(radius.body.completeness, 50);

    const done = await call("PATCH", "/me/profile", token, {
      onboardingCompleted: true,
    });
    assert.equal(done.body.onboardingCompleted, true);
    const completedAt = done.body.onboardingCompletedAt;
    assert.equal(typeof completedAt, "string");
    const again = await call("PATCH", "/me/profile", token, {
      onboardingCompleted: true,
    });
    assert.equal(again.body.onboardingCompletedAt, completedAt);
    const reset = await call("PATCH", "/me/profile", token, {
      onboardingCompleted: false,
    });
    assert.equal(reset.body.onboardingCompleted, false);
    assert.equal(reset.body.onboardingCompletedAt, null);
    assert.equal(reset.body.searchRadiusKm, 5);

    const cleared = await call("PATCH", "/me/profile", token, {
      preferredTimeRanges: [],
    });
    assert.deepEqual(cleared.body.preferredTimeRanges, []);
    assert.deepEqual(cleared.body.missingSteps, ["sports", "times", "level"]);
  });

  it("настройки напоминаний сохраняют false, независимы и не меняют заполненность", async () => {
    const token = await registerUser("reminders.profile");
    const daily = await call("PATCH", "/me/profile", token, {
      eventReminder24hEnabled: false,
    });
    assert.equal(daily.status, 200);
    assert.equal(daily.body.eventReminder24hEnabled, false);
    assert.equal(daily.body.eventReminder1hEnabled, true);
    assert.equal(daily.body.completeness, 0);
    const hourly = await call("PATCH", "/me/profile", token, {
      eventReminder1hEnabled: false,
    });
    assert.equal(hourly.body.eventReminder24hEnabled, false);
    assert.equal(hourly.body.eventReminder1hEnabled, false);
    await call("PATCH", "/me/profile", token, { onboardingCompleted: true });
    const saved = await call("GET", "/me/profile", token);
    assert.equal(saved.body.eventReminder24hEnabled, false);
    assert.equal(saved.body.eventReminder1hEnabled, false);
    const enabled = await call("PATCH", "/me/profile", token, {
      eventReminder24hEnabled: true,
    });
    assert.equal(enabled.body.eventReminder24hEnabled, true);
    assert.equal(enabled.body.eventReminder1hEnabled, false);
    for (const field of ["eventReminder24hEnabled", "eventReminder1hEnabled"]) {
      for (const value of [null, "false", 0, 1, [], {}]) {
        const invalid = await call("PATCH", "/me/profile", token, {
          [field]: value,
        });
        assert.equal(invalid.status, 400, JSON.stringify(invalid.body));
      }
    }
    const unchanged = await call("GET", "/me/profile", token);
    assert.equal(unchanged.body.eventReminder24hEnabled, true);
    assert.equal(unchanged.body.eventReminder1hEnabled, false);
  });

  it("PATCH сортирует и склеивает пересекающиеся и соседние диапазоны", async () => {
    const token = await registerUser("lena.profile");
    const response = await call("PATCH", "/me/profile", token, {
      preferredTimeRanges: [
        { from: 9000, to: 9360 },
        { from: 7560, to: 7920 },
        { from: 7900, to: 8220 },
        { from: 8220, to: 8580 },
        { from: 360, to: 720 },
      ],
    });
    assert.equal(response.status, 200, JSON.stringify(response.body));
    assert.deepEqual(response.body.preferredTimeRanges, [
      { from: 360, to: 720 },
      { from: 7560, to: 8580 },
      { from: 9000, to: 9360 },
    ]);
  });

  it("PATCH проверяет входные данные и ничего не пишет при ошибке", async () => {
    const token = await registerUser("vera.profile");
    for (const body of [
      {},
      { searchRadiusKm: 0 },
      { searchRadiusKm: 51 },
      { searchRadiusKm: 2.5 },
      { preferredTimeRanges: [{ from: 720, to: 720 }] },
      { preferredTimeRanges: [{ from: 720, to: 360 }] },
      { preferredTimeRanges: [{ from: -1, to: 360 }] },
      { preferredTimeRanges: [{ from: 10000, to: 10081 }] },
      { preferredTimeRanges: [{ from: 360 }] },
      { preferredTimeRanges: [{ from: "360", to: 720 }] },
      { preferredTimeRanges: ["weekend_morning"] },
      {
        preferredTimeRanges: Array.from({ length: 31 }, (_, index) => ({
          from: index * 100,
          to: index * 100 + 50,
        })),
      },
      { preferredTimeRanges: [{ from: 0, to: 60, extra: 1 }] },
      { onboardingCompleted: "yes" },
      { latitude: 55.75 },
    ]) {
      assertError(await call("PATCH", "/me/profile", token, body), 400);
    }
    const order = await call("PATCH", "/me/profile", token, {
      preferredTimeRanges: [{ from: 720, to: 360 }],
    });
    assert.deepEqual(order.body.details, [
      "preferredTimeRanges.0: начало должно быть раньше конца",
    ]);
    const profile = await call("GET", "/me/profile", token);
    assert.deepEqual(profile.body.preferredTimeRanges, []);
    assert.equal(profile.body.searchRadiusKm, 10);
  });

  it("PUT/DELETE интересов: уровень, роли, частичное обновление и шаг level", async () => {
    const token = await registerUser("gleb.profile");

    const football = await call("PUT", "/me/sports/1", token);
    assert.equal(football.status, 200, JSON.stringify(football.body));
    assert.deepEqual(football.body, {
      sport: { id: 1, name: "Футбол" },
      level: null,
      roleCodes: [],
    });
    let profile = await call("GET", "/me/profile", token);
    assert.deepEqual(profile.body.missingSteps, ["times", "radius", "level"]);
    assert.equal(profile.body.completeness, 25);

    const leveled = await call("PUT", "/me/sports/1", token, {
      level: "intermediate",
      roleCodes: [" goalkeeper ", "defender"],
    });
    assert.equal(leveled.status, 200, JSON.stringify(leveled.body));
    assert.deepEqual(leveled.body, {
      sport: { id: 1, name: "Футбол" },
      level: "intermediate",
      roleCodes: ["goalkeeper", "defender"],
    });
    profile = await call("GET", "/me/profile", token);
    assert.deepEqual(profile.body.missingSteps, ["times", "radius"]);
    assert.equal(profile.body.completeness, 50);

    const rolesOnly = await call("PUT", "/me/sports/1", token, {
      roleCodes: ["вратарь"],
    });
    assert.equal(rolesOnly.body.level, "intermediate");
    assert.deepEqual(rolesOnly.body.roleCodes, ["вратарь"]);

    const emptyBody = await call("PUT", "/me/sports/1", token, {});
    assert.equal(emptyBody.body.level, "intermediate");
    assert.deepEqual(emptyBody.body.roleCodes, ["вратарь"]);

    await call("PUT", "/me/sports/2", token, { level: "beginner" });
    profile = await call("GET", "/me/profile", token);
    assert.deepEqual(
      profile.body.interests.map(
        (interest: { sport: { name: string } }) => interest.sport.name,
      ),
      ["Футбол", "Шахматы"],
    );

    const clearedLevel = await call("PUT", "/me/sports/1", token, {
      level: null,
    });
    assert.equal(clearedLevel.body.level, null);
    profile = await call("GET", "/me/profile", token);
    assert.deepEqual(profile.body.missingSteps, ["times", "radius", "level"]);

    const removed = await call("DELETE", "/me/sports/1", token);
    assert.equal(removed.status, 204);
    assert.equal(removed.body, undefined);
    profile = await call("GET", "/me/profile", token);
    assert.deepEqual(
      profile.body.interests.map(
        (interest: { sport: { id: number } }) => interest.sport.id,
      ),
      [2],
    );
    assert.deepEqual(profile.body.missingSteps, ["times", "radius"]);

    const removedAgain = await call("DELETE", "/me/sports/1", token);
    assert.equal(removedAgain.status, 204);
  });

  it("PUT интереса: свой вариант вида спорта — 400, в интересы не попадает", async () => {
    const token = await registerUser("ivan.profile");
    const [padel] = persistence.store.seedSports(["Падел"], false);
    assert.equal(padel.isAdminDefined, false);
    const response = await call("PUT", `/me/sports/${padel.id}`, token, {
      level: "beginner",
    });
    assertError(response, 400);
    assert.equal(
      response.body.message,
      "В интересы можно добавить только вид спорта из справочника",
    );
    const profile = await call("GET", "/me/profile", token);
    assert.deepEqual(profile.body.interests, []);
    assert.ok(
      persistence.store.state.userSportInterests.every(
        (interest) => interest.sportId !== padel.id,
      ),
    );
  });

  it("PUT интереса: неизвестный вид спорта — 404, неверные поля — 400", async () => {
    const token = await registerUser("dina.profile");
    assertError(await call("PUT", "/me/sports/999", token, {}), 404);
    assertError(await call("PUT", "/me/sports/abc", token, {}), 404);
    assertError(await call("DELETE", "/me/sports/0", token), 404);
    for (const body of [
      { level: "pro" },
      { roleCodes: ["a", "b", "c", "d", "e", "f"] },
      { roleCodes: ["x".repeat(41)] },
      { roleCodes: ["   "] },
      { roleCodes: ["goalkeeper", "goalkeeper"] },
      { roleCodes: ["goalkeeper", " goalkeeper "] },
      { roleCodes: "goalkeeper" },
    ]) {
      assertError(await call("PUT", "/me/sports/1", token, body), 400);
    }
    const profile = await call("GET", "/me/profile", token);
    assert.deepEqual(profile.body.interests, []);
  });

  it("данные одного участника не видны другому", async () => {
    const first = await registerUser("egor.profile");
    const second = await registerUser("zoya.profile");
    await call("PUT", "/me/sports/3", first, { level: "advanced" });
    await call("PATCH", "/me/profile", first, {
      searchRadiusKm: 20,
      preferredTimeRanges: WEEKEND_MORNING,
    });
    const other = await call("GET", "/me/profile", second);
    assert.deepEqual(other.body.interests, []);
    assert.deepEqual(other.body.preferredTimeRanges, []);
    assert.equal(other.body.searchRadiusKm, 10);
  });

  it("без токена — 401, организация и админ — 403", async () => {
    assertError(await call("GET", "/me/profile"), 401);
    assertError(await call("PATCH", "/me/profile", undefined, {}), 401);

    const organization = await call(
      "POST",
      "/register/organization",
      undefined,
      {
        login: "club.profile",
        password: "s3cret-pass",
        name: "Пётр",
        organization: {
          name: "Клуб «Профиль»",
          description: "Клуб для проверки доступа к профилю",
          sportIds: [1],
        },
      },
    );
    assert.equal(organization.status, 201, JSON.stringify(organization.body));
    const admin = await call("POST", "/login", undefined, ADMIN);
    assert.equal(admin.status, 200, JSON.stringify(admin.body));

    for (const token of [
      String(organization.body.access_token),
      String(admin.body.access_token),
    ]) {
      assertError(await call("GET", "/me/profile", token), 403);
      assertError(
        await call("PATCH", "/me/profile", token, { searchRadiusKm: 5 }),
        403,
      );
      assertError(await call("PUT", "/me/sports/1", token, {}), 403);
      assertError(await call("DELETE", "/me/sports/1", token), 403);
    }
    const nonUserIds = new Set(
      persistence.store.state.users
        .filter((user) => user.role !== "user")
        .map((user) => user.id),
    );
    assert.equal(nonUserIds.size, 2);
    assert.ok(
      persistence.store.state.userProfiles.every(
        (profile) => !nonUserIds.has(profile.userId),
      ),
    );
    assert.ok(
      persistence.store.state.userSportInterests.every(
        (interest) => !nonUserIds.has(interest.userId),
      ),
    );
  });
});
