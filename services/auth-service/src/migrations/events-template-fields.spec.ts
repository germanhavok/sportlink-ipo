import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryRunner } from "typeorm";
import { EventsTemplateFields1762000900000 } from "./1762000900000-EventsTemplateFields";

/** Проверяет DDL без подключения к БД или исполнения миграции. */
test("B3: миграция создаёт квоты, FK с SET NULL и заменяет старое правило skill_level", async () => {
  const queries: string[] = [];
  const runner = {
    query: async (sql: string) => {
      queries.push(sql);
    },
  } as unknown as QueryRunner;
  const migration = new EventsTemplateFields1762000900000();
  await migration.up(runner);
  const sql = queries.join("\n");
  assert.match(sql, /level_min IN \('beginner','intermediate','advanced'\)/);
  assert.match(sql, /template_snapshot jsonb/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS event_teams/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS event_role_slots/);
  assert.match(sql, /REFERENCES event_teams\(id\) ON DELETE SET NULL/);
  assert.match(sql, /REFERENCES event_role_slots\(id\) ON DELETE SET NULL/);
  assert.match(sql, /DROP CONSTRAINT IF EXISTS events_format_rules_check/);
  assert.match(sql, /level_min IS NOT NULL/);
  assert.doesNotMatch(sql, /skill_level IS NOT NULL/);
  queries.length = 0;
  await migration.down(runner);
  assert.match(queries.join("\n"), /skill_level IS NOT NULL/);
  assert.ok(
    queries[0].indexOf(
      "DROP CONSTRAINT IF EXISTS event_participations_team_fk",
    ) < queries[0].indexOf("DROP TABLE IF EXISTS event_teams"),
  );
});
