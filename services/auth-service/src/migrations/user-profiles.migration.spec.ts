import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { QueryRunner } from "typeorm";
import { UserProfiles1762000700000 } from "./1762000700000-UserProfiles";
import { MIGRATIONS } from "./index";

function recordingRunner() {
  const queries: string[] = [];
  const runner = {
    query: async (sql: string) => {
      queries.push(sql.replace(/\s+/g, " ").trim());
      return [];
    },
  } as unknown as QueryRunner;
  return { runner, queries };
}

describe("миграция UserProfiles", () => {
  it("зарегистрирована в списке миграций", () => {
    assert.ok(MIGRATIONS.includes(UserProfiles1762000700000));
  });

  it("up идемпотентна и не трогает существующие данные", async () => {
    const { runner, queries } = recordingRunner();
    await new UserProfiles1762000700000().up(runner);
    assert.ok(queries.length > 0);
    for (const sql of queries) {
      assert.match(sql, /^CREATE (TABLE|INDEX) IF NOT EXISTS /, sql);
      assert.doesNotMatch(
        sql,
        /\b(DROP|TRUNCATE|DELETE FROM|UPDATE \w+ SET|ALTER TABLE)\b/,
        sql,
      );
    }
    const profiles = queries.find((sql) =>
      sql.startsWith("CREATE TABLE IF NOT EXISTS user_profiles ("),
    );
    assert.ok(profiles);
    assert.match(profiles, /search_radius_km BETWEEN 1 AND 50/);
    assert.match(
      profiles,
      /preferred_time_ranges INT4MULTIRANGE NOT NULL DEFAULT '\{\}'::int4multirange/,
    );
    assert.match(
      profiles,
      /preferred_time_ranges <@ int4multirange\(int4range\(0, 10080\)\)/,
    );
    assert.match(profiles, /REFERENCES users \(id\) ON DELETE CASCADE/);
    const interests = queries.find((sql) =>
      sql.startsWith("CREATE TABLE IF NOT EXISTS user_sport_interests ("),
    );
    assert.ok(interests);
    assert.match(interests, /PRIMARY KEY \(user_id, sport_id\)/);
    assert.match(interests, /REFERENCES sports \(id\) ON DELETE CASCADE/);
    assert.match(
      interests,
      /level IN \('beginner', 'intermediate', 'advanced'\)/,
    );
  });

  it("down удаляет обе таблицы в обратном порядке", async () => {
    const { runner, queries } = recordingRunner();
    await new UserProfiles1762000700000().down(runner);
    assert.deepEqual(queries, [
      "DROP TABLE IF EXISTS user_sport_interests",
      "DROP TABLE IF EXISTS user_profiles",
    ]);
  });
});
