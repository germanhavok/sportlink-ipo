import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DataSource, getMetadataArgsStorage, QueryRunner } from "typeorm";
import { ENTITIES } from "../config/database.options";
import { EventParticipation } from "../participations/event-participation.entity";
import { ParticipationStatus } from "../participations/participation-status.enum";
import { MIGRATIONS } from "./index";
import { Participations1762000300000 } from "./1762000300000-Participations";

function recorder() {
  const queries: string[] = [];
  const runner = {
    query: async (sql: string) => {
      queries.push(sql.replace(/\s+/g, " ").trim());
      return [];
    },
  } as unknown as QueryRunner;
  return { queries, runner };
}

describe("participations migration", () => {
  it("registers entity and migration and builds relation metadata without connecting", async () => {
    assert.ok(ENTITIES.includes(EventParticipation));
    assert.ok(MIGRATIONS.includes(Participations1762000300000));
    class MetadataDataSource extends DataSource {
      async buildForTest() {
        await this.buildMetadatas();
      }
    }
    const source = new MetadataDataSource({
      type: "postgres",
      entities: ENTITIES,
      synchronize: false,
    });
    await source.buildForTest();
    const metadata = source.getMetadata(EventParticipation);
    assert.deepEqual(
      metadata.uniques[0]!.columns.map((column) => column.databaseName),
      ["event_id", "user_id"],
    );
    assert.deepEqual(
      metadata.foreignKeys.map((key) => key.columns[0]!.databaseName).sort(),
      ["decided_by_user_id", "event_id", "user_id"],
    );
  });
  it("creates only idempotent new DDL, status check, unique pair and expected foreign keys", async () => {
    const { runner, queries } = recorder();
    await new Participations1762000300000().up(runner);
    assert.equal(queries.length, 3);
    for (const sql of queries) {
      assert.match(sql, /^CREATE (TABLE|INDEX) IF NOT EXISTS /);
      assert.doesNotMatch(
        sql,
        /\b(DROP TABLE|DROP COLUMN|DELETE FROM|TRUNCATE|UPDATE \w+ SET)\b/,
      );
    }
    const table = queries[0]!;
    assert.match(table, /UNIQUE \(event_id, user_id\)/);
    for (const status of Object.values(ParticipationStatus))
      assert.ok(table.includes(`'${status}'`));
    for (const column of ["team_id", "role_slot_id", "invite_id"])
      assert.ok(table.includes(`${column} INTEGER NULL,`));
    for (const column of ["message", "answer", "decision_reason"])
      assert.ok(table.includes(`${column} VARCHAR(500) NULL`));
    for (const column of ["first_time", "meet_request"])
      assert.ok(table.includes(`${column} BOOLEAN NOT NULL DEFAULT false`));
    assert.match(
      table,
      /event_id INTEGER NOT NULL REFERENCES events\(id\) ON DELETE RESTRICT/,
    );
    assert.match(
      table,
      /user_id INTEGER NOT NULL REFERENCES users\(id\) ON DELETE RESTRICT/,
    );
  });
  it("keeps all scalar entity columns in the SQL schema", async () => {
    const { runner, queries } = recorder();
    await new Participations1762000300000().up(runner);
    const columns = getMetadataArgsStorage().columns.filter(
      (column) => column.target === EventParticipation,
    );
    for (const column of columns) {
      const name = column.options.name ?? column.propertyName;
      assert.match(queries[0]!, new RegExp(`\\b${name}\\b`));
    }
  });
  it("down removes only its own table (including dependent indexes)", async () => {
    const { runner, queries } = recorder();
    await new Participations1762000300000().down(runner);
    assert.deepEqual(queries, ["DROP TABLE IF EXISTS event_participations"]);
  });
});
