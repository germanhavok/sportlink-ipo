import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DataSource, QueryRunner } from "typeorm";
import { buildPostgresOptions } from "../config/database.options";
import { EventsCore1762000200000 } from "./1762000200000-EventsCore";

describe("B1: миграция и метаданные без подключения к БД", () => {
  it("готовит бесплатные опубликованные встречи, не выдумывая координаты старых", async () => {
    const statements: string[] = [];
    const runner = {
      query: async (sql: string) => {
        statements.push(sql);
      },
    } as unknown as QueryRunner;
    await new EventsCore1762000200000().up(runner);
    const sql = statements.join("\n");
    assert.match(sql, /WHERE status = 'draft'/);
    assert.match(sql, /SET status = 'cancelled'/);
    assert.match(sql, /price_minor IS NULL AND currency IS NULL/);
    assert.match(
      sql,
      /ADD COLUMN IF NOT EXISTS organization_id.*REFERENCES organizations/,
    );
    assert.match(sql, /latitude NUMERIC\(9,6\)/);
    assert.match(sql, /NOT VALID/);
    assert.match(
      sql,
      /location_type = 'online'.*latitude IS NULL AND longitude IS NULL/,
    );
    assert.doesNotMatch(
      sql,
      /SET latitude|SET longitude|DROP TABLE|DELETE FROM/,
    );
    statements.length = 0;
    await new EventsCore1762000200000().down(runner);
    const down = statements.join("\n");
    assert.match(down, /SET DEFAULT 'draft'/);
    assert.match(down, /ELSE 'unpublished'/);
    assert.match(down, /events_currency_check/);
    assert.doesNotMatch(down, /DROP TABLE|DELETE FROM/);
  });

  it("сущность содержит новые колонки, numeric преобразуется в number", async () => {
    const source = new DataSource({
      ...buildPostgresOptions(() => undefined),
      migrationsRun: false,
    });
    await (
      source as unknown as { buildMetadatas(): Promise<void> }
    ).buildMetadatas();
    const metadata = source.entityMetadatas.find(
      (m) => m.tableName === "events",
    )!;
    for (const name of [
      "organization_id",
      "location_type",
      "latitude",
      "longitude",
      "private_info",
      "allow_late_join",
      "cancel_reason",
      "cancelled_at",
      "moderation_reason",
      "moderated_by_user_id",
      "moderated_at",
    ]) {
      assert.ok(
        metadata.columns.some((c) => c.databaseName === name),
        name,
      );
    }
    const transformer = metadata.columns.find(
      (c) => c.databaseName === "latitude",
    )!.transformer;
    assert.ok(transformer && !Array.isArray(transformer));
    assert.equal(transformer.from("55.750000"), 55.75);
    assert.equal(transformer.from(null), null);
    assert.equal(
      metadata.columns.find((c) => c.databaseName === "status")!.default,
      "published",
    );
  });
});
