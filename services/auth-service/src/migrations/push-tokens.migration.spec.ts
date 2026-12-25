import assert from "node:assert/strict";
import { it } from "node:test";
import { QueryRunner } from "typeorm";
import { PushTokens1762001400000 } from "./1762001400000-PushTokens";
import { MIGRATIONS } from "./index";

function recordingRunner(queries: string[]): QueryRunner {
  return {
    query: async (sql: string) => {
      queries.push(sql);
      return [];
    },
  } as unknown as QueryRunner;
}

it("миграция пуш-токенов зарегистрирована, идемпотентна и каскадно привязана к сессии и пользователю", async () => {
  assert.ok(MIGRATIONS.includes(PushTokens1762001400000));
  const queries: string[] = [];
  await new PushTokens1762001400000().up(recordingRunner(queries));
  assert.equal(queries.length, 2);
  for (const sql of queries) {
    assert.match(sql.trim(), /^CREATE (TABLE|INDEX) IF NOT EXISTS /);
    assert.doesNotMatch(
      sql,
      /\b(DROP|TRUNCATE|DELETE FROM|UPDATE \w+ SET|ALTER TABLE)\b/,
    );
  }
  assert.match(queries[0], /CREATE TABLE IF NOT EXISTS push_tokens/);
  assert.match(
    queries[0],
    /session_id UUID PRIMARY KEY REFERENCES auth_sessions\(id\) ON DELETE CASCADE/,
  );
  assert.match(
    queries[0],
    /user_id INTEGER NOT NULL REFERENCES users\(id\) ON DELETE CASCADE/,
  );
  assert.match(queries[0], /token TEXT NOT NULL UNIQUE/);
  assert.match(queries[1], /push_tokens_user_idx ON push_tokens \(user_id\)/);
});

it("откат миграции пуш-токенов удаляет только её таблицу", async () => {
  const queries: string[] = [];
  await new PushTokens1762001400000().down(recordingRunner(queries));
  assert.deepEqual(queries, ["DROP TABLE IF EXISTS push_tokens"]);
});
