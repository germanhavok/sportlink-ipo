import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DataSource, QueryResult } from "typeorm";
import { ENTITIES } from "../config/database.options";
import { MIGRATIONS } from "../migrations";
import { EventBans1762000800000 } from "../migrations/1762000800000-EventBans";
import {
  createInMemoryPersistence,
  FakeClock,
} from "../testing/in-memory-persistence";
import { EventBan } from "./event-ban.entity";

describe("B5: хранение блокировок и миграция без подключения к БД", () => {
  it("регистрирует составной ключ и FK, а SQL соответствует метаданным", async () => {
    class MetadataSource extends DataSource {
      async buildForTest() {
        await this.buildMetadatas();
      }
    }
    const source = new MetadataSource({
      type: "postgres",
      entities: ENTITIES,
      synchronize: false,
    });
    await source.buildForTest();
    assert.ok(ENTITIES.includes(EventBan));
    assert.ok(MIGRATIONS.includes(EventBans1762000800000));
    const metadata = source.getMetadata(EventBan);
    assert.deepEqual(
      metadata.primaryColumns.map((c) => c.databaseName),
      ["event_id", "user_id"],
    );
    assert.deepEqual(
      metadata.foreignKeys
        .map((k) => [k.columns[0]!.databaseName, k.onDelete])
        .sort(),
      [
        ["event_id", "RESTRICT"],
        ["user_id", "RESTRICT"],
      ],
    );
    const queries: string[] = [];
    const runner = source.createQueryRunner();
    runner.query = async (sql: string) => {
      queries.push(sql.replace(/\s+/g, " ").trim());
      return new QueryResult();
    };
    const migration = new EventBans1762000800000();
    await migration.up(runner);
    assert.equal(queries.length, 1);
    const sql = queries[0]!;
    assert.match(sql, /^CREATE TABLE IF NOT EXISTS event_bans/);
    assert.match(sql, /PRIMARY KEY \(event_id, user_id\)/);
    assert.match(sql, /reason VARCHAR\(500\) NULL/);
    assert.match(
      sql,
      /event_id INTEGER NOT NULL REFERENCES events\(id\) ON DELETE RESTRICT/,
    );
    assert.match(
      sql,
      /user_id INTEGER NOT NULL REFERENCES users\(id\) ON DELETE RESTRICT/,
    );
    assert.doesNotMatch(
      sql,
      /\b(UPDATE|DELETE|DROP|TRUNCATE)\s+(TABLE|FROM|event_bans)\b/,
    );
    for (const column of metadata.columns)
      assert.ok(sql.includes(column.databaseName));
    await migration.down(runner);
    assert.equal(queries[1], "DROP TABLE IF EXISTS event_bans");
  });

  it("изолирует события, возвращает копии и откатывает создание/удаление бана", async () => {
    const clock = new FakeClock();
    const p = createInMemoryPersistence(clock);
    await p.eventBans.create(1, 2, "Причина");
    clock.advanceSeconds(1);
    await p.eventBans.create(2, 2, null);
    const listed = await p.eventBans.list(1);
    assert.equal(listed.length, 1);
    listed[0]!.reason = "Не должно сохраниться";
    assert.equal((await p.eventBans.find(1, 2))!.reason, "Причина");
    assert.equal(await p.eventBans.find(1, 3), null);
    await assert.rejects(
      p.transactions.run(async (repos) => {
        await repos.eventBans.delete(1, 2);
        await repos.eventBans.create(1, 3, null);
        throw new Error("rollback");
      }),
      /rollback/,
    );
    assert.ok(await p.eventBans.find(1, 2));
    assert.equal(await p.eventBans.find(1, 3), null);
    await p.eventBans.delete(1, 2);
    await p.eventBans.delete(1, 2);
    assert.equal(await p.eventBans.find(1, 2), null);
    assert.ok(await p.eventBans.find(2, 2));
  });
});
