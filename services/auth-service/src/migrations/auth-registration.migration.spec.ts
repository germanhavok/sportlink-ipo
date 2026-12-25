import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { QueryRunner } from "typeorm";
import {
  AuthRegistration1760860800000,
  SYSTEM_SPORTS,
} from "./1760860800000-AuthRegistration";

function recordingRunner() {
  const queries: Array<{ sql: string; parameters?: unknown[] }> = [];
  const runner = {
    query: async (sql: string, parameters?: unknown[]) => {
      queries.push({ sql: sql.replace(/\s+/g, " ").trim(), parameters });
      return [];
    },
  } as unknown as QueryRunner;
  return { runner, queries };
}

describe("миграция AuthRegistration", () => {
  it("up идемпотентна: только IF NOT EXISTS, условные ограничения и ON CONFLICT DO NOTHING", async () => {
    const { runner, queries } = recordingRunner();
    await new AuthRegistration1760860800000().up(runner);
    for (const { sql } of queries) {
      const idempotent =
        /^CREATE (TABLE|INDEX) IF NOT EXISTS /.test(sql) ||
        /^ALTER TABLE users ADD COLUMN IF NOT EXISTS /.test(sql) ||
        /^DO \$\$ BEGIN IF NOT EXISTS/.test(sql) ||
        /ON CONFLICT \(normalized_name\) DO NOTHING$/.test(sql);
      assert.ok(idempotent, sql);
      assert.doesNotMatch(
        sql,
        /\b(DROP TABLE|DROP COLUMN|TRUNCATE|DELETE FROM|UPDATE \w+ SET)\b/,
        sql,
      );
    }
    for (const table of [
      "sports",
      "organizations",
      "organization_sports",
      "auth_sessions",
    ]) {
      assert.ok(
        queries.some(({ sql }) =>
          sql.startsWith(`CREATE TABLE IF NOT EXISTS ${table} (`),
        ),
        table,
      );
    }
  });

  it("засевает 20 системных видов спорта с нормализованными ключами", async () => {
    const { runner, queries } = recordingRunner();
    await new AuthRegistration1760860800000().up(runner);
    const seed = queries.find(({ sql }) =>
      sql.startsWith("INSERT INTO sports"),
    );
    assert.ok(seed?.parameters);
    assert.equal(seed.parameters.length, SYSTEM_SPORTS.length * 2);
    assert.equal(seed.sql.match(/\$\d+/g)?.length, SYSTEM_SPORTS.length * 2);
    assert.deepEqual(seed.parameters.slice(0, 4), [
      "Футбол",
      "футбол",
      "Баскетбол",
      "баскетбол",
    ]);
  });

  it("down удаляет новые объекты в порядке зависимостей и не трогает таблицу users и refresh_token_hash", async () => {
    const { runner, queries } = recordingRunner();
    await new AuthRegistration1760860800000().down(runner);
    const sql = queries.map((query) => query.sql);
    assert.deepEqual(sql.slice(0, 4), [
      "DROP TABLE IF EXISTS auth_sessions",
      "DROP TABLE IF EXISTS organization_sports",
      "DROP TABLE IF EXISTS organizations",
      "DROP TABLE IF EXISTS sports",
    ]);
    assert.ok(
      sql.every(
        (statement) =>
          !/DROP TABLE IF EXISTS users|refresh_token_hash/.test(statement),
      ),
    );
    assert.ok(sql.includes("ALTER TABLE users DROP COLUMN IF EXISTS role"));
  });
});
