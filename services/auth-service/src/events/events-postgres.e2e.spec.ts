import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { TypeOrmModule } from "@nestjs/typeorm";
import { test } from "node:test";
import { DataSource } from "typeorm";
import { checkEventRemindersPostgres } from "../testing/event-reminders-postgres";
import { configureApp } from "../app.setup";
import { AuthModule } from "../auth/auth.module";
import { ENTITIES } from "../config/database.options";
import { MIGRATIONS } from "../migrations";
import { PersistenceModule } from "../persistence/persistence.module";
import { EventsModule } from "./events.module";

const databaseUrl = process.env.AUTH_EVENTS_TEST_DATABASE_URL;
function record(value: unknown): Record<string, unknown> {
  assert.ok(
    value !== null && typeof value === "object" && !Array.isArray(value),
  );
  return value as Record<string, unknown>;
}

test(
  "B1 HTTP + isolated PostgreSQL with actual JWT and sessions",
  { skip: !databaseUrl },
  async (t) => {
    const target = new URL(databaseUrl!);
    assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(target.hostname));
    assert.ok(target.pathname.endsWith("_test"));
    assert.equal(target.search, "");
    assert.equal(target.hash, "");
    assert.ok(["postgres:", "postgresql:"].includes(target.protocol));
    @Module({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          skipProcessEnv: true,
          load: [
            () => ({
              AUTH_JWT_SECRET: "isolated-postgres-test-secret-0123456789",
              NODE_ENV: "test",
            }),
          ],
        }),
        TypeOrmModule.forRoot({
          type: "postgres",
          url: databaseUrl,
          entities: ENTITIES,
          migrations: MIGRATIONS,
          synchronize: false,
          migrationsRun: true,
          retryAttempts: 0,
        }),
        PersistenceModule,
        AuthModule,
        EventsModule,
      ],
    })
    class TestAppModule {}
    const app = await NestFactory.create(TestAppModule, {
      logger: false,
      abortOnError: false,
    });
    configureApp(app);
    await app.listen(0, "127.0.0.1");
    t.after(() => app.close());
    const base = await app.getUrl();
    const db = app.get(DataSource);
    async function call(
      method: string,
      path: string,
      body?: unknown,
      token?: string,
      version?: string,
    ) {
      const response = await fetch(`${base}/api/v1${path}`, {
        method,
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
          ...(version ? { "if-match": version } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const raw = await response.text();
      const payload: unknown = raw ? JSON.parse(raw) : undefined;
      return {
        status: response.status,
        body: payload,
        etag: response.headers.get("etag"),
      };
    }
    const register = async () => {
      const response = await call("POST", "/register", {
        login: `test.${randomUUID().replace(/-/g, "")}`,
        password: "local-test-password-123",
        name: "Тестовый участник",
      });
      assert.equal(response.status, 201);
      const body = record(response.body);
      return {
        access: String(body.access_token),
        refresh: String(body.refresh_token),
      };
    };
    const alice = await register();
    const bob = await register();
    const customSportName = `Тест ${randomUUID()}`;
    const body = {
      customSportName,
      title: "Совместная встреча",
      description: "Спортивная встреча",
      location: "Вход в парк",
      latitude: 55.75,
      longitude: 37.61,
      startsAt: new Date(Date.now() + 86400000).toISOString(),
      privateInfo: "Закрытая ссылка",
    };
    let id: number;
    let sportId: number;
    let version: string;

    await t.test(
      "публикация сохраняется, собственный спорт не дублируется, координаты возвращаются числами",
      async () => {
        const responses = await Promise.all(
          [alice, bob].map((actor) =>
            call("POST", "/events", body, actor.access),
          ),
        );
        for (const response of responses)
          assert.equal(response.status, 201, JSON.stringify(response.body));
        const created = record(responses[0].body);
        id = Number(created.id);
        sportId = Number(created.sportId);
        version = responses[0].etag!;
        assert.equal(record(responses[1].body).sportId, sportId);
        assert.equal(created.status, "published");
        assert.equal(created.latitude, 55.75);
        assert.equal(created.longitude, 37.61);
        assert.equal("priceMinor" in created, false);
        const publicCard = record((await call("GET", `/events/${id}`)).body);
        assert.equal(publicCard.privateInfo, null);
        assert.equal(
          record(
            (await call("GET", `/events/${id}`, undefined, alice.access)).body,
          ).privateInfo,
          "Закрытая ссылка",
        );
        const rows: unknown = await db.query(
          "SELECT status, price_minor, currency, latitude::float8 AS latitude FROM events WHERE id=$1",
          [id],
        );
        assert.ok(Array.isArray(rows));
        assert.deepEqual(rows[0], {
          status: "published",
          price_minor: null,
          currency: null,
          latitude: 55.75,
        });
      },
    );

    await t.test(
      "JWT и ETag обязательны, конкурентные PATCH не перезаписывают одну версию",
      async () => {
        for (const token of [undefined, alice.refresh, `${alice.access}x`])
          assert.equal(
            (
              await call(
                "PATCH",
                `/events/${id}`,
                { title: "X" },
                token,
                version,
              )
            ).status,
            401,
          );
        assert.equal(
          (
            await call(
              "PATCH",
              `/events/${id}`,
              { title: "X" },
              bob.access,
              version,
            )
          ).status,
          403,
        );
        assert.equal(
          (await call("PATCH", `/events/${id}`, { title: "X" }, alice.access))
            .status,
          428,
        );
        const updates = await Promise.all(
          ["А", "Б"].map((title) =>
            call("PATCH", `/events/${id}`, { title }, alice.access, version),
          ),
        );
        assert.deepEqual(updates.map((r) => r.status).sort(), [200, 412]);
        version = updates.find((r) => r.status === 200)!.etag!;
        assert.equal(
          record((await call("GET", `/events/${id}`)).body).version,
          2,
        );
      },
    );

    await t.test(
      "ошибка после создания собственного спорта откатывает всю транзакцию",
      async () => {
        const failedName = `Откат ${randomUUID()}`;
        const failed = await call(
          "POST",
          "/events",
          {
            ...body,
            customSportName: failedName,
            startsAt: "2000-01-01T00:00:00Z",
          },
          alice.access,
        );
        assert.equal(failed.status, 400);
        const rows: unknown = await db.query(
          "SELECT id FROM sports WHERE name=$1",
          [failedName],
        );
        assert.deepEqual(rows, []);
      },
    );

    await t.test(
      "отмена окончательна, повтор идемпотентен, история сохраняет причину",
      async () => {
        const cancelled = await call(
          "POST",
          `/events/${id}/cancel`,
          { reason: "Дождь" },
          alice.access,
          version,
        );
        assert.equal(cancelled.status, 200);
        const repeat = await call(
          "POST",
          `/events/${id}/cancel`,
          {},
          alice.access,
          cancelled.etag!,
        );
        assert.equal(repeat.etag, cancelled.etag);
        assert.equal(
          record((await call("GET", `/events/${id}`)).body).cancelReason,
          "Дождь",
        );
        const own = record(
          (await call("POST", "/events/query-own", { id }, alice.access)).body,
        );
        assert.ok(Array.isArray(own.items));
        assert.equal(record(own.items[0]).status, "cancelled");
        assert.equal(
          (
            await call(
              "PATCH",
              `/events/${id}`,
              { title: "Вернуть" },
              alice.access,
              cancelled.etag!,
            )
          ).status,
          409,
        );
        assert.equal(
          (
            await call(
              "POST",
              `/events/${id}/publish`,
              {},
              alice.access,
              cancelled.etag!,
            )
          ).status,
          404,
        );
        assert.equal(
          (
            await call(
              "DELETE",
              `/events/${id}`,
              undefined,
              alice.access,
              cancelled.etag!,
            )
          ).status,
          404,
        );
        assert.ok(sportId > 0);
      },
    );
    await checkEventRemindersPostgres(t, db);
  },
);
