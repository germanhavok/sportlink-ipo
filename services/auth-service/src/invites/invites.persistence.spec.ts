import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DataSource, QueryRunner, getMetadataArgsStorage } from "typeorm";
import { ENTITIES } from "../config/database.options";
import { MIGRATIONS } from "../migrations";
import { EventInvites1762000850000 } from "../migrations/1762000850000-EventInvites";
import { createTypeOrmRepositories } from "../persistence/typeorm-persistence";
import { TypeOrmInvitesRepository } from "./typeorm-invites.repository";
import { EventInvite } from "./event-invite.entity";

class OfflineDataSource extends DataSource {
  async metadata() {
    await this.buildMetadatas();
  }
}

describe("B6: схема и SQL без подключения к БД", () => {
  it("регистрирует миграцию и сущность, создаёт ограничения и удаляет только собственные объекты", async () => {
    assert.ok(ENTITIES.includes(EventInvite));
    assert.ok(MIGRATIONS.includes(EventInvites1762000850000));
    const queries: string[] = [];
    const runner = {
      query: async (sql: string) => {
        queries.push(sql.replace(/\s+/g, " ").trim());
      },
    } as unknown as QueryRunner;
    const migration = new EventInvites1762000850000();
    await migration.up(runner);
    assert.match(queries[0], /^CREATE TABLE IF NOT EXISTS event_invites/);
    for (const column of getMetadataArgsStorage().columns.filter(
      (c) => c.target === EventInvite,
    ))
      assert.ok(
        queries[0].includes(column.options.name ?? column.propertyName),
      );
    assert.match(queries[0], /max_uses BETWEEN 1 AND 100/);
    assert.match(queries[0], /used_count >= 0 AND used_count <= max_uses/);
    assert.match(queries[0], /REFERENCES events\(id\)/);
    assert.match(queries[0], /REFERENCES users\(id\)/);
    assert.match(
      queries[1],
      /CREATE UNIQUE INDEX IF NOT EXISTS .* ON event_invites\(token\)/,
    );
    assert.match(queries[3], /IF NOT EXISTS .*event_participations_invite_fk/);
    assert.match(
      queries[3],
      /FOREIGN KEY \(invite_id\) REFERENCES event_invites\(id\) ON DELETE SET NULL/,
    );
    const source = new OfflineDataSource({
      type: "postgres",
      entities: ENTITIES,
    });
    await source.metadata();
    const metadata = source.getMetadata(EventInvite);
    assert.equal(metadata.tableName, "event_invites");
    assert.ok(
      metadata.indices.some(
        (i) => i.isUnique && i.columns[0].propertyName === "token",
      ),
    );
    queries.length = 0;
    await migration.down(runner);
    assert.deepEqual(queries, [
      "ALTER TABLE event_participations DROP CONSTRAINT IF EXISTS event_participations_invite_fk",
      "DROP TABLE IF EXISTS event_invites",
    ]);
  });

  it("использует менеджер транзакции, параметризованные токены и стабильный список", async () => {
    const source = new OfflineDataSource({
      type: "postgres",
      entities: ENTITIES,
    });
    await source.metadata();
    const queries: { sql: string; parameters: unknown[] }[] = [];
    const runner = {
      connection: source,
      isTransactionActive: true,
      isReleased: false,
      data: {},
      broadcaster: { broadcast: async () => undefined },
      getReplicationMode: () => "master",
      query: async (
        sql: string,
        parameters: unknown[] = [],
        structured?: boolean,
      ) => {
        queries.push({ sql, parameters });
        return structured ? { records: [], raw: [], affected: 0 } : [];
      },
    } as unknown as QueryRunner;
    const repos = createTypeOrmRepositories(source.createEntityManager(runner));
    assert.ok(repos.invites instanceof TypeOrmInvitesRepository);
    assert.equal(await repos.invites.findByToken("untrusted-token"), null);
    assert.match(queries[0].sql, /"token" = \$1/);
    assert.deepEqual(queries[0].parameters, ["untrusted-token"]);
    assert.ok(!queries[0].sql.includes("untrusted-token"));
    queries.length = 0;
    await repos.invites.list(9);
    assert.deepEqual(queries[0].parameters, [9]);
    assert.match(queries[0].sql, /ORDER BY .*"created_at" DESC, .*"id" DESC/);
    queries.length = 0;
    await repos.events.findById(9, true);
    assert.match(queries[0].sql, /FOR UPDATE$/);
  });
});
