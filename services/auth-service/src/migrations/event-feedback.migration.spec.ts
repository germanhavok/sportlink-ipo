import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { QueryRunner } from "typeorm";
import { EventFeedback1762001000000 } from "./1762001000000-EventFeedback";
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

describe("миграция EventFeedback", () => {
  it("зарегистрирована в списке миграций", () => {
    assert.ok(MIGRATIONS.includes(EventFeedback1762001000000));
  });

  it("up идемпотентна и не трогает существующие данные", async () => {
    const { runner, queries } = recordingRunner();
    await new EventFeedback1762001000000().up(runner);
    assert.ok(queries.length > 0);
    for (const sql of queries) {
      assert.match(sql, /^CREATE (TABLE|INDEX) IF NOT EXISTS /, sql);
      assert.doesNotMatch(
        sql,
        /\b(DROP|TRUNCATE|DELETE FROM|UPDATE \w+ SET|ALTER TABLE)\b/,
        sql,
      );
    }
    const table = queries.find((sql) =>
      sql.startsWith("CREATE TABLE IF NOT EXISTS event_feedback ("),
    );
    assert.ok(table);
    assert.match(table, /UNIQUE \(user_id, event_id, type\)/);
    assert.match(table, /REFERENCES users \(id\) ON DELETE CASCADE/);
    assert.match(table, /REFERENCES events \(id\) ON DELETE CASCADE/);
    assert.match(table, /type IN \('not_interested', 'liked', 'disliked'\)/);
    assert.match(
      table,
      /reason IN \('too_far', 'bad_time', 'wrong_level', 'not_my_sport', 'other'\)/,
    );
    assert.match(table, /\(type = 'not_interested'\) = \(reason IS NOT NULL\)/);
    assert.ok(
      queries.some((sql) =>
        sql.includes(
          "event_feedback_user_created_idx ON event_feedback (user_id, created_at)",
        ),
      ),
    );
  });

  it("down удаляет таблицу", async () => {
    const { runner, queries } = recordingRunner();
    await new EventFeedback1762001000000().down(runner);
    assert.deepEqual(queries, ["DROP TABLE IF EXISTS event_feedback"]);
  });
});
