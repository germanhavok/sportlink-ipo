import assert from "node:assert/strict";
import { INestApplication, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { after, before, describe, it } from "node:test";
import { AdminModule } from "./admin/admin.module";
import { configureApp, setupSwagger } from "./app.setup";
import { AuthModule } from "./auth/auth.module";
import { OrganizationsModule } from "./organizations/organizations.module";
import { SportsModule } from "./sports/sports.module";
import { SportTemplate } from "./sports/sport-template";
import { TEST_AUTH_CONFIG, TEST_SPORTS } from "./testing/fixtures";
import {
  createInMemoryPersistence,
  InMemoryPersistenceModule,
} from "./testing/in-memory-persistence";
import { systemClock } from "./common/clock";

const ADMIN = { login: "root", password: "admin-pass-123" };

interface JsonResponse {
  status: number;
  body: any;
}

describe("HTTP API (in-memory хранилище)", () => {
  let app: INestApplication;
  let baseUrl: string;

  async function call(
    method: string,
    path: string,
    options: {
      token?: string;
      body?: unknown;
      raw?: string;
      ifMatch?: string;
    } = {},
  ) {
    const headers: Record<string, string> = {};
    if (options.ifMatch) headers["if-match"] = options.ifMatch;
    if (options.token) {
      headers.authorization = `Bearer ${options.token}`;
    }
    if (options.body !== undefined || options.raw !== undefined) {
      headers["content-type"] = "application/json";
    }
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body:
        options.raw ??
        (options.body === undefined ? undefined : JSON.stringify(options.body)),
    });
    const text = await response.text();
    return {
      status: response.status,
      body: text ? JSON.parse(text) : undefined,
    } satisfies JsonResponse;
  }

  function assertError(
    response: JsonResponse,
    status: number,
    message?: string,
  ): void {
    assert.equal(response.status, status, JSON.stringify(response.body));
    assert.equal(response.body.statusCode, status);
    assert.equal(typeof response.body.error, "string");
    assert.equal(typeof response.body.message, "string");
    if (message) {
      assert.equal(response.body.message, message);
    }
  }

  before(async () => {
    const persistence = createInMemoryPersistence(systemClock);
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
            }),
          ],
        }),
        InMemoryPersistenceModule.register(persistence),
        AuthModule,
        SportsModule,
        OrganizationsModule,
        AdminModule,
      ],
    })
    class TestAppModule {}

    app = await NestFactory.create(TestAppModule, { logger: false });
    configureApp(app);
    setupSwagger(app);
    await app.listen(0, "127.0.0.1");
    baseUrl = (await app.getUrl()).replace("[::1]", "127.0.0.1");
  });

  after(async () => {
    await app?.close();
  });

  it("регистрация пользователя: 201, повтор логина в другом регистре — 409, ошибки валидации — 400 с details", async () => {
    const created = await call("POST", "/api/v1/register", {
      body: { login: "Ivan", password: "s3cret-pass", name: "Иван" },
    });
    assert.equal(created.status, 201);
    assert.equal(typeof created.body.access_token, "string");
    assert.equal(typeof created.body.refresh_token, "string");

    assertError(
      await call("POST", "/api/v1/register", {
        body: { login: "IVAN", password: "s3cret-pass", name: "Иван" },
      }),
      409,
      "Логин уже занят",
    );

    const invalid = await call("POST", "/api/v1/register", {
      body: { login: "x", password: "1", extra: 1 },
    });
    assertError(invalid, 400, "Некорректные данные");
    assert.ok(invalid.body.details.includes("extra: неизвестное поле"));
    assert.ok(invalid.body.details.includes("name: обязательное поле"));

    assertError(
      await call("POST", "/api/v1/register", { raw: "{oops" }),
      400,
      "Некорректный запрос",
    );
  });

  it("вход: 200 с парой токенов, неверный пароль — 401", async () => {
    const ok = await call("POST", "/api/v1/login", {
      body: { login: "ivan", password: "s3cret-pass" },
    });
    assert.equal(ok.status, 200);
    assertError(
      await call("POST", "/api/v1/login", {
        body: { login: "ivan", password: "wrong-pass" },
      }),
      401,
      "Неверный логин или пароль",
    );
  });

  it("me, refresh и logout работают по сессии", async () => {
    const tokens = (
      await call("POST", "/api/v1/login", {
        body: { login: "ivan", password: "s3cret-pass" },
      })
    ).body;
    assertError(await call("GET", "/api/v1/me"), 401);
    const me = await call("GET", "/api/v1/me", { token: tokens.access_token });
    assert.equal(me.status, 200);
    assert.deepEqual(
      {
        login: me.body.login,
        role: me.body.role,
        organization: me.body.organization,
      },
      { login: "ivan", role: "user", organization: null },
    );

    assertError(await call("GET", "/api/v1/refresh_tokens_pair"), 401);
    const refreshed = await call("GET", "/api/v1/refresh_tokens_pair", {
      token: tokens.refresh_token,
    });
    assert.equal(refreshed.status, 200);
    const again = await call("GET", "/api/v1/refresh_tokens_pair", {
      token: tokens.refresh_token,
    });
    assert.equal(again.status, 200);

    const logout = await call("POST", "/api/v1/logout", {
      token: refreshed.body.access_token,
    });
    assert.equal(logout.status, 204);
    assert.equal(logout.body, undefined);
    assertError(
      await call("GET", "/api/v1/me", { token: tokens.access_token }),
      401,
    );
    assertError(
      await call("GET", "/api/v1/refresh_tokens_pair", {
        token: again.body.refresh_token,
      }),
      401,
    );
  });

  it("справочник видов спорта: публичный список, добавление 201/200 только администратором", async () => {
    const list = await call("GET", "/api/v1/sports?search=%D1%88%D0%B0%D1%85");
    assert.equal(list.status, 200);
    assert.deepEqual(list.body, [
      {
        id: 2,
        name: "Шахматы",
        isSystem: true,
        isAdminDefined: true,
        isPopular: false,
        defaultFormat: "open_group",
        version: 1,
        template: { ...new SportTemplate() },
      },
    ]);
    assertError(
      await call("GET", "/api/v1/sports?search=" + "x".repeat(61)),
      400,
    );

    assertError(
      await call("POST", "/api/v1/sports", { body: { name: "Падел" } }),
      401,
    );
    const token = (
      await call("POST", "/api/v1/login", {
        body: { login: "ivan", password: "s3cret-pass" },
      })
    ).body.access_token;
    assertError(
      await call("POST", "/api/v1/sports", { token, body: { name: "Запрет" } }),
      403,
    );
    assertError(
      await call("PATCH", "/api/v1/sports/1", {
        token,
        body: { name: "Запрет" },
      }),
      403,
    );
    assertError(await call("DELETE", "/api/v1/sports/1", { token }), 403);
    const adminToken = (await call("POST", "/api/v1/login", { body: ADMIN }))
      .body.access_token;
    const created = await call("POST", "/api/v1/sports", {
      token: adminToken,
      body: { name: "Падел" },
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.isSystem, false);
    const existing = await call("POST", "/api/v1/sports", {
      token: adminToken,
      body: { name: "  падел " },
    });
    assert.equal(existing.status, 200);
    assert.deepEqual(existing.body, created.body);
    assert.equal(created.body.isAdminDefined, true);
    const patched = await call("PATCH", `/api/v1/sports/${created.body.id}`, {
      token: adminToken,
      body: { name: "Падел официальный" },
      ifMatch: '"1"',
    });
    assert.equal(patched.status, 200);
    assert.equal(
      (
        await call("DELETE", `/api/v1/sports/${created.body.id}`, {
          token: adminToken,
          ifMatch: '"2"',
        })
      ).status,
      204,
    );
  });

  it("организация: регистрация, модерация администратором и публичный каталог", async () => {
    const registered = await call("POST", "/api/v1/register/organization", {
      body: {
        login: "chess.club",
        password: "s3cret-pass",
        name: "Пётр",
        organization: {
          name: "Шахматный клуб «Ладья»",
          description: "Клуб любителей шахмат для всех возрастов",
          sportIds: [2],
          newSportNames: ["Го"],
        },
      },
    });
    assert.equal(registered.status, 201);
    const orgToken = registered.body.access_token;
    for (const method of ["POST", "PATCH", "DELETE"])
      assertError(
        await call(
          method,
          method === "POST" ? "/api/v1/sports" : "/api/v1/sports/1",
          {
            token: orgToken,
            ...(method === "DELETE" ? {} : { body: { name: "Запрет" } }),
          },
        ),
        403,
      );

    assertError(
      await call("POST", "/api/v1/register/organization", {
        body: {
          login: "other.club",
          password: "s3cret-pass",
          name: "Анна",
          organization: {
            name: "Клуб",
            description: "Описание клуба любителей",
            sportIds: [999],
          },
        },
      }),
      400,
      "Указан неизвестный вид спорта",
    );

    const mine = await call("GET", "/api/v1/organizations/me", {
      token: orgToken,
    });
    assert.equal(mine.status, 200);
    assert.equal(mine.body.status, "pending");
    assert.deepEqual(
      mine.body.sports.map((sport: { name: string }) => sport.name),
      ["Шахматы", "Го"],
    );
    const custom = mine.body.sports.find(
      (s: { isAdminDefined: boolean }) => !s.isAdminDefined,
    );
    assert.equal(custom.name, "Го");
    assert.equal(
      (await call("GET", `/api/v1/sports/${custom.id}`)).status,
      404,
    );
    assert.deepEqual(
      (await call("GET", "/api/v1/sports?search=" + encodeURIComponent("Го")))
        .body,
      [],
    );
    const suggestions = await call(
      "GET",
      "/api/v1/sports/suggest?q=" + encodeURIComponent("Го"),
    );
    assert.equal(suggestions.status, 200);
    assert.ok(
      suggestions.body.every(
        (s: { isAdminDefined: boolean }) => s.isAdminDefined,
      ),
    );
    assert.equal(
      (await call("GET", "/api/v1/sports/suggest?q=" + "x".repeat(61))).status,
      400,
    );
    assert.deepEqual(
      (
        await call(
          "GET",
          "/api/v1/custom-sports?search=" + encodeURIComponent(" ГО "),
        )
      ).body,
      [{ id: custom.id, name: "Го", eventsCount: 0 }],
    );
    const organizationId: number = mine.body.id;

    const userToken = (
      await call("POST", "/api/v1/login", {
        body: { login: "ivan", password: "s3cret-pass" },
      })
    ).body.access_token;
    assertError(
      await call("GET", "/api/v1/organizations/me", { token: userToken }),
      403,
      "Недостаточно прав",
    );
    assertError(
      await call("GET", "/api/v1/admin/organizations", { token: userToken }),
      403,
    );
    assertError(
      await call("GET", `/api/v1/organizations/${organizationId}`),
      404,
      "Организация не найдена",
    );

    const adminToken = (await call("POST", "/api/v1/login", { body: ADMIN }))
      .body.access_token;
    const queue = await call(
      "GET",
      "/api/v1/admin/organizations?status=pending",
      { token: adminToken },
    );
    assert.equal(queue.status, 200);
    assert.equal(queue.body.total, 1);
    assert.equal(queue.body.items[0].account.login, "chess.club");
    assert.equal(queue.body.page, 1);
    assert.equal(queue.body.limit, 20);

    const approved = await call(
      "POST",
      `/api/v1/admin/organizations/${organizationId}/approve`,
      { token: adminToken },
    );
    assert.equal(approved.status, 200);
    assert.equal(approved.body.status, "approved");
    assert.equal(approved.body.reviewedBy.login, ADMIN.login);
    assertError(
      await call(
        "POST",
        `/api/v1/admin/organizations/${organizationId}/approve`,
        { token: adminToken },
      ),
      409,
    );
    assertError(
      await call("POST", "/api/v1/admin/organizations/777/approve", {
        token: adminToken,
      }),
      404,
    );
    assertError(
      await call("GET", "/api/v1/admin/organizations/abc", {
        token: adminToken,
      }),
      404,
    );

    const publicCard = await call(
      "GET",
      `/api/v1/organizations/${organizationId}`,
    );
    assert.equal(publicCard.status, 200);
    assert.equal(publicCard.body.status, undefined);
    const catalog = await call(
      "GET",
      "/api/v1/organizations?sportId=2&page=1&limit=10",
    );
    assert.equal(catalog.status, 200);
    assert.equal(catalog.body.total, 1);
    assertError(await call("GET", "/api/v1/organizations?limit=0"), 400);

    const shortReason = await call(
      "POST",
      `/api/v1/admin/organizations/${organizationId}/reject`,
      {
        token: adminToken,
        body: { reason: "нет" },
      },
    );
    assertError(shortReason, 400);
    const rejected = await call(
      "POST",
      `/api/v1/admin/organizations/${organizationId}/reject`,
      {
        token: adminToken,
        body: { reason: "Не указаны контакты" },
      },
    );
    assert.equal(rejected.status, 200);
    assert.equal(rejected.body.rejectionReason, "Не указаны контакты");
    assertError(
      await call("GET", `/api/v1/organizations/${organizationId}`),
      404,
    );

    const resubmitted = await call("PATCH", "/api/v1/organizations/me", {
      token: orgToken,
      body: { contactEmail: "club@example.com", city: null },
    });
    assert.equal(resubmitted.status, 200);
    assert.equal(resubmitted.body.status, "pending");
    assert.equal(resubmitted.body.rejectionReason, null);
    assert.equal(resubmitted.body.contactEmail, "club@example.com");

    const me = await call("GET", "/api/v1/me", { token: orgToken });
    assert.equal(me.body.organization.status, "pending");

    const users = await call("GET", "/api/v1/admin/users?role=organization", {
      token: adminToken,
    });
    assert.equal(users.status, 200);
    assert.deepEqual(
      users.body.items.map((user: { login: string }) => user.login),
      ["chess.club"],
    );
  });

  it("неизвестный маршрут отвечает ErrorResponseDto 404", async () => {
    assertError(await call("GET", "/api/v1/unknown"), 404, "Ресурс не найден");
  });

  it("Swagger JSON доступен на /api/v1/auth/docs-json", async () => {
    const response = await call("GET", "/api/v1/auth/docs-json");
    assert.equal(response.status, 200);
    assert.equal(response.body.info.title, "auth-service");
    assert.ok(response.body.paths["/api/v1/register/organization"]);
  });
});
