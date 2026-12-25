import assert from "node:assert/strict";
import { it } from "node:test";
import { QueryRunner } from "typeorm";
import { SpecialGroups1762001500000 } from "./1762001500000-SpecialGroups";
import { MIGRATIONS } from "./index";
it("special groups migration prepares dictionary, six seeds, FK and private preferences without execution", async () => {
  assert.ok(MIGRATIONS.includes(SpecialGroups1762001500000));
  const timestamps = MIGRATIONS.map((migration) =>
    Number(migration.name.slice(-13)),
  );
  assert.equal(new Set(timestamps).size, timestamps.length);
  assert.equal(
    Number(SpecialGroups1762001500000.name.slice(-13)),
    1762001500000,
  );
  const queries: string[] = [];
  const runner = {
    query: async (sql: string) => {
      queries.push(sql);
    },
  } as unknown as QueryRunner;
  await new SpecialGroups1762001500000().up(runner);
  const sql = queries.join("\n");
  for (const name of [
    "Люди на колясках",
    "Люди с ограничениями движения",
    "Беременные",
    "Слабовидящие",
    "Слабослышащие",
    "Люди 65+",
  ])
    assert.ok(sql.includes(name));
  assert.match(sql, /REFERENCES special_groups\(id\) ON DELETE RESTRICT/);
  assert.match(sql, /preferred_special_group_ids INTEGER\[\] NOT NULL DEFAULT/);
  assert.match(sql, /replace\(lower\(regexp_replace/);
  queries.length = 0;
  await new SpecialGroups1762001500000().down(runner);
  assert.equal(queries.length, 3);
});
