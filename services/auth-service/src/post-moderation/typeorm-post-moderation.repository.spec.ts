import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { DataSource, EntityManager, QueryRunner } from "typeorm";
import { buildPostgresOptions } from "../config/database.options";
import { TypeOrmPostModerationRepository } from "./typeorm-post-moderation.repository";

describe("SQL модерации постов без базы данных", () => {
  let manager: EntityManager;
  const queries: { sql: string; parameters: unknown[] }[] = [];
  before(async () => {
    const source = new DataSource({
      ...buildPostgresOptions(() => undefined),
      migrationsRun: false,
      host: "127.0.0.1",
      port: 1,
    });
    await (
      source as unknown as { buildMetadatas(): Promise<void> }
    ).buildMetadatas();
    const runner = {
      connection: source,
      isTransactionActive: true,
      isReleased: false,
      data: {},
      broadcaster: { broadcast: async () => undefined },
      getReplicationMode: () => "master",
      release: async () => undefined,
      startTransaction: async () => undefined,
      commitTransaction: async () => undefined,
      rollbackTransaction: async () => undefined,
      query: async (
        sql: string,
        parameters: unknown[] = [],
        structured?: boolean,
      ) => {
        queries.push({ sql, parameters });
        return structured ? { records: [], raw: [], affected: 0 } : [];
      },
    } as unknown as QueryRunner & { manager: EntityManager };
    manager = source.createEntityManager(runner);
    runner.manager = manager;
  });

  it("страница и total выполняются двумя запросами с JOIN авторов и без бинарного фото", async () => {
    queries.length = 0;
    assert.deepEqual(
      await new TypeOrmPostModerationRepository(manager).list({
        page: 2,
        limit: 10,
      }),
      { items: [], total: 0 },
    );
    assert.equal(queries.length, 2);
    const page = queries.find(({ sql }) => /LIMIT 10/.test(sql))!;
    assert.match(page.sql, /LEFT JOIN "users"/);
    assert.match(page.sql, /LEFT JOIN "organizations"/);
    assert.match(page.sql, /"post"\."created_at" DESC, "post"\."id" DESC/);
    assert.match(page.sql, /LIMIT 10 OFFSET 10/);
    assert.doesNotMatch(page.sql, /"post"\."photo"(?: |,)/);
    for (const query of queries) {
      assert.match(query.sql, /"post"\."deleted_at" IS NULL/);
      assert.deepEqual(query.parameters, ["published", "hidden"]);
    }
  });

  it("скрытие читает строку с FOR UPDATE и не выбирает бинарное фото", async () => {
    queries.length = 0;
    await assert.rejects(
      new TypeOrmPostModerationRepository(manager).hide(
        123,
        9,
        "Причина скрытия",
        new Date(),
      ),
      { status: 404 },
    );
    assert.equal(queries.length, 1);
    assert.match(queries[0].sql, /FOR UPDATE/);
    assert.doesNotMatch(queries[0].sql, /"AuthorPost"\."photo"(?: |,)/);
    assert.deepEqual(queries[0].parameters, [123]);
  });
});
