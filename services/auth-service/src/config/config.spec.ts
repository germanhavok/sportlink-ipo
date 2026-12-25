import assert from "node:assert/strict";
import { Logger } from "@nestjs/common";
import { DataSource } from "typeorm";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { describe, it } from "node:test";
import { loadAuthConfig } from "./auth.config";
import { buildPostgresOptions, ENTITIES, parsePort } from "./database.options";
import { FIREBASE_SERVICE_ACCOUNT_PATH, loadPushConfig } from "./push.config";
import { PushToken } from "../push/push-token.entity";
import { MIGRATIONS } from "../migrations";

const silentLogger = { warn: () => undefined } as unknown as Logger;

function env(values: Record<string, string>) {
  return (name: string) => values[name];
}

describe("parsePort", () => {
  it("возвращает число или 5432 по умолчанию", () => {
    assert.equal(parsePort(undefined), 5432);
    assert.equal(parsePort(""), 5432);
    assert.equal(parsePort(" 30544 "), 30544);
  });

  it("отклоняет нечисловые и вне диапазона значения", () => {
    for (const raw of ["abc", "5432x", "0", "65536", "-1", "1.5"]) {
      assert.throws(() => parsePort(raw), /POSTGRES_PORT/, raw);
    }
  });
});

describe("buildPostgresOptions", () => {
  it("не синхронизирует схему и запускает миграции по умолчанию", () => {
    const options = buildPostgresOptions(
      env({ POSTGRES_PORT: "6543", POSTGRES_HOST: "db" }),
    );
    assert.equal(options.port, 6543);
    assert.equal(options.host, "db");
    assert.equal(options.synchronize, false);
    assert.equal(options.migrationsRun, true);
    assert.equal(options.migrations, MIGRATIONS);
  });

  it("отключает автозапуск только при явном DB_MIGRATIONS_RUN=false", () => {
    for (const value of ["true", "1", "", "FALSE"]) {
      assert.equal(
        buildPostgresOptions(env({ DB_MIGRATIONS_RUN: value })).migrationsRun,
        true,
        value,
      );
    }
    assert.equal(
      buildPostgresOptions(env({ DB_MIGRATIONS_RUN: "false" })).migrationsRun,
      false,
    );
  });
});

describe("TypeORM startup migrations (без подключения к БД)", () => {
  it("ожидает миграции до завершения initialize и отключает их при false", async (t) => {
    for (const disabled of [false, true]) {
      const source = new DataSource(
        buildPostgresOptions(
          env(disabled ? { DB_MIGRATIONS_RUN: "false" } : {}),
        ),
      );
      t.mock.method(source.driver, "connect", async () => undefined);
      t.mock.method(source.driver, "afterConnect", async () => undefined);
      t.mock.method(source.driver, "disconnect", async () => undefined);
      const effects: string[] = [];
      const migrations = t.mock.method(source, "runMigrations", async () => {
        await new Promise<void>((resolve) => setImmediate(resolve));
        effects.push("migrated");
        return [];
      });
      await source.initialize();
      effects.push("ready");
      assert.deepEqual(effects, disabled ? ["ready"] : ["migrated", "ready"]);
      assert.equal(migrations.mock.callCount(), disabled ? 0 : 1);
      await source.destroy();
    }
  });

  it("не завершает initialize успешно при ошибке миграции", async (t) => {
    const source = new DataSource(buildPostgresOptions(env({})));
    t.mock.method(source.driver, "connect", async () => undefined);
    t.mock.method(source.driver, "afterConnect", async () => undefined);
    const disconnect = t.mock.method(
      source.driver,
      "disconnect",
      async () => undefined,
    );
    t.mock.method(source, "runMigrations", async () => {
      throw new Error("synthetic migration failure");
    });
    await assert.rejects(source.initialize(), /synthetic migration failure/);
    assert.equal(source.isInitialized, false);
    assert.equal(disconnect.mock.callCount(), 1);
  });
});

describe("loadAuthConfig", () => {
  it("читает секрет и TTL, некорректные TTL заменяет значениями по умолчанию", () => {
    assert.deepEqual(
      loadAuthConfig(
        env({
          AUTH_JWT_SECRET: "s",
          AUTH_ACCESS_TTL_SECONDS: "60",
          AUTH_REFRESH_TTL_SECONDS: "-5",
        }),
      ),
      { jwtSecret: "s", accessTtlSeconds: 60, refreshTtlSeconds: 2592000 },
    );
  });

  it("в production без AUTH_JWT_SECRET не стартует, вне production берёт секрет разработки", () => {
    assert.throws(
      () => loadAuthConfig(env({ NODE_ENV: "production" }), silentLogger),
      /AUTH_JWT_SECRET/,
    );
    const config = loadAuthConfig(env({}), silentLogger);
    assert.ok(config.jwtSecret.length > 0);
    assert.equal(config.accessTtlSeconds, 900);
  });
});

describe("loadPushConfig", () => {
  const FAKE_KEY =
    "-----BEGIN PRIVATE KEY-----\nabc\ndef\n-----END PRIVATE KEY-----\n";

  function recordingLogger() {
    const messages: { level: string; text: string }[] = [];
    const logger = {
      warn: (text: string) => messages.push({ level: "warn", text }),
      error: (text: string) => messages.push({ level: "error", text }),
    } as unknown as Logger;
    return { logger, messages };
  }

  function writeAccount(content: string): string {
    const dir = mkdtempSync(join(tmpdir(), "push-config-"));
    const file = join(dir, "firebase-service-account.json");
    writeFileSync(file, content, "utf8");
    return file;
  }

  it("по умолчанию ищет файл в корне сервиса", () => {
    assert.equal(
      basename(FIREBASE_SERVICE_ACCOUNT_PATH),
      "firebase-service-account.json",
    );
    assert.ok(
      existsSync(join(dirname(FIREBASE_SERVICE_ACCOUNT_PATH), "package.json")),
    );
  });

  it("читает учётные данные из JSON сервисного аккаунта", () => {
    const { logger, messages } = recordingLogger();
    const file = writeAccount(
      JSON.stringify({
        type: "service_account",
        project_id: " championship ",
        client_email: "push@championship.iam.gserviceaccount.com",
        private_key: FAKE_KEY,
      }),
    );
    assert.deepEqual(loadPushConfig(file, logger), {
      projectId: "championship",
      clientEmail: "push@championship.iam.gserviceaccount.com",
      privateKey: FAKE_KEY.trim(),
    });
    assert.deepEqual(messages, []);
  });

  it("без файла отключает пуши с предупреждением", () => {
    const { logger, messages } = recordingLogger();
    const missing = join(
      mkdtempSync(join(tmpdir(), "push-config-")),
      "firebase-service-account.json",
    );
    assert.equal(loadPushConfig(missing, logger), null);
    assert.deepEqual(
      messages.map((message) => message.level),
      ["warn"],
    );
  });

  it("при битом JSON отключает пуши и не пишет содержимое файла в лог", () => {
    const { logger, messages } = recordingLogger();
    assert.equal(
      loadPushConfig(writeAccount(`{"private_key": "${"x".repeat(8)}`), logger),
      null,
    );
    assert.equal(messages.length, 1);
    assert.equal(messages[0].level, "error");
    assert.doesNotMatch(messages[0].text, /xxxxxxxx/);
  });

  it("при неполном файле отключает пуши и называет недостающие поля", () => {
    const { logger, messages } = recordingLogger();
    const file = writeAccount(
      JSON.stringify({ project_id: "championship", private_key: " " }),
    );
    assert.equal(loadPushConfig(file, logger), null);
    assert.equal(messages.length, 1);
    assert.equal(messages[0].level, "error");
    assert.match(messages[0].text, /client_email, private_key/);
    assert.doesNotMatch(messages[0].text, /project_id/);
  });
});

it("сущность пуш-токена зарегистрирована в ENTITIES", () => {
  assert.ok(ENTITIES.includes(PushToken));
});
