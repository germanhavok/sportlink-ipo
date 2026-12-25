import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryRunner } from "typeorm";
import { SportCatalogDemoEvents1762001700000 } from "./1762001700000-SportCatalogDemoEvents";
import { SportCatalog1762001600000 } from "./1762001600000-SportCatalog";
import { SPORT_CATALOG_DEMO_EVENTS } from "./data/sport-catalog-demo-events";
import { SPORT_CATALOG_SEEDS } from "./sport-catalog-seeds";

test("каталог сохраняет пользовательское дзюдо и добавляет официальный вид с тем же именем", async () => {
  const queries: string[] = [];
  const runner = {
    query: async (sql: string) => {
      queries.push(sql);
      return sql.startsWith("SELECT id FROM sports") ? [{ id: 501 }] : [];
    },
  } as unknown as QueryRunner;

  await new SportCatalog1762001600000().up(runner);
  assert.ok(
    queries.indexOf(
      "ALTER TABLE sports DROP CONSTRAINT sports_normalized_name_key",
    ) < queries.findIndex((sql) => sql.startsWith("INSERT INTO sports")),
  );
  assert.ok(
    queries.some((sql) =>
      sql.includes(
        "sports_catalog_normalized_name_key ON sports (normalized_name) WHERE is_admin_defined",
      ),
    ),
  );
  assert.ok(
    queries.some((sql) =>
      sql.includes(
        "sports_custom_normalized_name_key ON sports (normalized_name) WHERE NOT is_admin_defined",
      ),
    ),
  );
  assert.ok(
    queries.some((sql) => sql.includes("ON CONFLICT DO NOTHING RETURNING id")),
  );
  assert.ok(
    queries.some((sql) =>
      sql.includes("WHERE normalized_name = $1 AND is_admin_defined = true"),
    ),
  );
  assert.equal(
    queries.filter((sql) => sql.startsWith("UPDATE sports SET")).length,
    SPORT_CATALOG_SEEDS.length,
  );
});

test("новый набор покрывает каждый вид спорта нужным количеством встреч", () => {
  const counts = new Map<string, number>();
  for (const event of SPORT_CATALOG_DEMO_EVENTS) {
    counts.set(event.sport, (counts.get(event.sport) ?? 0) + 1);
    assert.ok(
      event.starts_at.startsWith("2026-11") ||
        event.starts_at.startsWith("2026-12"),
    );
    assert.ok(event.max_participants >= event.min_participants);
    assert.equal(event.location_type === "online", event.latitude === null);
    assert.equal(event.location_type === "online", event.longitude === null);
  }
  assert.equal(counts.size, 150);
  assert.equal(SPORT_CATALOG_DEMO_EVENTS.length, 760);
  for (const count of counts.values()) assert.ok(count === 4 || count === 12);
  for (const sport of SPORT_CATALOG_SEEDS.filter((seed) => seed.popular)) {
    const events = SPORT_CATALOG_DEMO_EVENTS.filter(
      (event) => event.sport === sport.name,
    );
    assert.equal(
      events.filter((event) => event.location.startsWith("Москва,")).length,
      6,
      sport.name,
    );
    assert.equal(
      events.filter((event) => event.location.startsWith("Красноярск,")).length,
      6,
      sport.name,
    );
  }
  for (const name of [
    "Лыжи",
    "Лыжные гонки",
    "Конькобежный спорт",
    "Фигурное катание",
    "Хоккей",
  ]) {
    assert.equal(
      SPORT_CATALOG_DEMO_EVENTS.filter(
        (event) =>
          event.sport === name && event.location.startsWith("Красноярск,"),
      ).length,
      3,
      name,
    );
  }
});

test("up ограничивает удаление владельцем, down — ключами нового набора", async () => {
  const calls: Array<{ sql: string; parameters: unknown[] }> = [];
  const runner = {
    query: async (sql: string, parameters: unknown[] = []) => {
      calls.push({ sql, parameters });
      if (sql.includes("SELECT id FROM users")) return [{ id: 17 }];
      if (sql.includes("SELECT key FROM unnest")) return [];
      return [];
    },
  } as unknown as QueryRunner;

  const migration = new SportCatalogDemoEvents1762001700000();
  await migration.up(runner);
  const deletes = calls.filter(({ sql }) => sql.startsWith("DELETE FROM"));
  assert.equal(deletes.length, 3);
  for (const { sql, parameters } of deletes) {
    assert.match(sql, /organizer_user_id = \$1/);
    assert.deepEqual(parameters, [17]);
  }
  const insert = calls.find(({ sql }) => sql.includes("INSERT INTO events"));
  assert.ok(insert);
  assert.equal(JSON.parse(insert.parameters[0] as string).length, 760);

  calls.length = 0;
  await migration.down(runner);
  const rollbackDeletes = calls.filter(({ sql }) =>
    sql.startsWith("DELETE FROM"),
  );
  assert.equal(rollbackDeletes.length, 3);
  for (const { sql, parameters } of rollbackDeletes) {
    assert.match(sql, /ev\.organizer_user_id = \$2/);
    assert.equal(parameters[1], 17);
    assert.equal(JSON.parse(parameters[0] as string).length, 760);
  }
});
