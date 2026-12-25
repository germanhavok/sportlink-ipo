import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryRunner } from "typeorm";
import { SportCatalogEventTitles1792482014630 } from "./1792482014630-SportCatalogEventTitles";
import { MIGRATIONS } from "./index";

test("исправляет 120 названий популярных демо-встреч и откатывает только их", async () => {
  const calls: Array<{ sql: string; parameters: unknown[] }> = [];
  const runner = {
    query: async (sql: string, parameters: unknown[] = []) => {
      calls.push({ sql, parameters });
      return sql.startsWith("SELECT id FROM users") ? [{ id: 17 }] : [];
    },
  } as unknown as QueryRunner;
  const migration = new SportCatalogEventTitles1792482014630();

  assert.ok(MIGRATIONS.includes(SportCatalogEventTitles1792482014630));
  await migration.up(runner);
  await migration.down(runner);

  const updates = calls.filter(({ sql }) => sql.startsWith("UPDATE events"));
  assert.equal(updates.length, 2);
  for (const { sql, parameters } of updates) {
    assert.match(sql, /ev\.organizer_user_id = \$2/);
    assert.match(sql, /ev\.starts_at = f\.starts_at::timestamptz/);
    assert.match(sql, /ev\.title = CASE WHEN \$3/);
    assert.equal(parameters[1], 17);
    const fixes = JSON.parse(parameters[0] as string) as Array<{
      old_title: string;
      new_title: string;
    }>;
    assert.equal(fixes.length, 120);
    for (const fix of fixes) {
      assert.match(fix.old_title, / — undefined (?:7|8|9|10|11|12)$/);
      assert.doesNotMatch(fix.new_title, /undefined/);
    }
  }
  assert.equal(updates[0].parameters[2], false);
  assert.equal(updates[1].parameters[2], true);
});
