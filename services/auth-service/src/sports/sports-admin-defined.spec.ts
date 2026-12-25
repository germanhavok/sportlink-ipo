import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EntityManager, QueryRunner } from "typeorm";
import { ApiException } from "../common/api-exception";
import { SportsAdminDefined1762000100000 } from "../migrations/1762000100000-SportsAdminDefined";
import {
  createInMemoryPersistence,
  FakeClock,
} from "../testing/in-memory-persistence";
import { createTestContext } from "../testing/fixtures";
import { SportsService } from "./sports.service";
import { TypeOrmSportsRepository } from "./typeorm-sports.repository";

const status = (expected: number) => (error: unknown) =>
  error instanceof ApiException && error.getStatus() === expected;

describe("Официальный справочник и свои варианты в sports", () => {
  it("нормализует варианты, сохраняет первого автора при гонке и возвращает официальный при совпадении", async () => {
    const p = createInMemoryPersistence(new FakeClock());
    p.store.seedSports(["Футбол", "Ёга"]);
    const [a, b] = await Promise.all([
      p.sports.findOrCreateCustom("Падел", 1),
      p.sports.findOrCreateCustom(" ПАДЕЛ ", 2),
    ]);
    assert.equal(a.id, b.id);
    assert.equal(a.isAdminDefined, false);
    assert.equal(b.createdByUserId, 1);
    assert.equal((await p.sports.findOrCreateCustom("футбол", 2)).id, 1);
    assert.equal((await p.sports.findOrCreateCustom(" ЕГА ", 2)).id, 2);
    assert.equal(p.store.state.sports.length, 3);
    assert.equal((await p.sports.findById(a.id))?.name, "Падел");
    assert.equal(await p.sports.findCatalogById(a.id), null);
  });

  it("не выдаёт свои варианты через list/get/suggest и не принимает их через admin POST/PATCH/DELETE", async () => {
    const p = createInMemoryPersistence(new FakeClock());
    p.store.seedSports([
      "Футбол",
      "Баскетбол",
      "Футбол мини",
      "Футбол пляжный",
      "Футбол детский",
      "Футбол женский",
    ]);
    const custom = await p.sports.findOrCreateCustom("Футбик", 1);
    const service = new SportsService(p.sports);
    assert.ok((await service.list()).every((s) => s.isAdminDefined));
    assert.equal((await service.list("футбик")).length, 0);
    await assert.rejects(service.findById(custom.id), status(404));
    const suggestions = await service.suggest("футбик");
    assert.equal(suggestions[0].name, "Футбол");
    assert.ok(suggestions.every((s) => s.isAdminDefined));
    assert.equal((await service.suggest("баскет"))[0].name, "Баскетбол");
    assert.equal((await service.suggest("футбол")).length, 5);
    assert.deepEqual(await service.suggest(""), []);
    await assert.rejects(
      service.create(" ФУТБИК ", 2),
      (error) =>
        status(409)(error) &&
        error instanceof Error &&
        error.message ===
          "Такое название уже предложено пользователями — примите его в справочник в очереди предложенных",
    );
    await assert.rejects(
      service.update(custom.id, 1, { name: "Новое" }),
      status(404),
    );
    await assert.rejects(service.delete(custom.id, 1), status(404));
    assert.deepEqual(await service.listCustom(" ФУТБИК "), [
      { id: custom.id, name: "Футбик", eventsCount: 0 },
    ]);
    assert.deepEqual(await service.listCustom("%"), []);
  });

  it("регистрация организации сохраняет варианты в общей связи и показывает флаг во всех DTO", async () => {
    const { auth, organizations, persistence } = createTestContext();
    const tokens = await auth.registerOrganization({
      login: "padel.club",
      password: "strong-test-password",
      name: "Клуб",
      organization: {
        name: "Падел клуб",
        description: "Открытые спортивные встречи",
        newSportNames: ["Падел", " ПАДЕЛ ", "футбол"],
      },
    });
    const actor = await auth.authenticateAccess(tokens.access_token);
    const mine = await organizations.getMine(actor.id);
    assert.equal(mine.sports.length, 2);
    const custom = mine.sports.find((s) => !s.isAdminDefined);
    assert.equal(custom?.name, "Падел");
    assert.equal(
      (await organizations.getForAdmin(mine.id)).sports.find(
        (s) => s.id === custom?.id,
      )?.isAdminDefined,
      false,
    );
    assert.equal(
      (await auth.me(actor)).organization?.sports.find(
        (s) => s.id === custom?.id,
      )?.isAdminDefined,
      false,
    );
    const resubmitted = await organizations.updateMine(actor.id, {
      sportIds: mine.sports.map((s) => s.id),
      city: "Москва",
    });
    assert.equal(
      resubmitted.sports.find((s) => s.id === custom?.id)?.isAdminDefined,
      false,
    );
    await organizations.approve(actor.id, mine.id);
    assert.equal(
      (await organizations.getPublic(mine.id)).sports.find(
        (s) => s.id === custom?.id,
      )?.isAdminDefined,
      false,
    );
    assert.ok(
      persistence.store.state.organizations[0].sportIds.includes(custom!.id),
    );
  });

  it("откатывает создание варианта вместе с транзакцией", async () => {
    const p = createInMemoryPersistence(new FakeClock());
    await assert.rejects(
      p.transactions.run(async (tx) => {
        await tx.sports.findOrCreateCustom("Падел", 1);
        throw new Error("rollback");
      }),
      /rollback/,
    );
    assert.equal(p.store.state.sports.length, 0);
  });

  it("TypeORM использует ON CONFLICT и перечитывает победивший официальный вид", async () => {
    const queries: { sql: string; parameters: unknown[] }[] = [];
    const official = {
      id: 1,
      name: "Футбол",
      normalizedName: "футбол",
      isAdminDefined: true,
    };
    let reads = 0;
    const manager = {
      query: async (sql: string, parameters: unknown[]) => {
        queries.push({ sql, parameters });
        return [];
      },
      getRepository: () => ({
        findOneBy: async () => (++reads % 2 === 0 ? official : null),
      }),
    } as unknown as EntityManager;
    const repository = new TypeOrmSportsRepository(manager);
    const [a, b] = await Promise.all([
      repository.findOrCreateCustom(" ФУТБОЛ ", 2),
      repository.findOrCreateCustom("футбол", 3),
    ]);
    assert.equal(a.id, b.id);
    assert.equal(a.isAdminDefined, true);
    assert.ok(queries.every((q) => q.sql.includes("ON CONFLICT DO NOTHING")));
    assert.deepEqual(queries[0].parameters, [
      "ФУТБОЛ",
      "футбол",
      2,
      "open_group",
      false,
    ]);
  });

  it("миграция учитывает системные записи, роль автора и NULL, создаёт частичные индексы и обратима", async () => {
    const queries: string[] = [];
    const runner = {
      query: async (sql: string) => {
        queries.push(sql);
      },
    } as unknown as QueryRunner;
    const migration = new SportsAdminDefined1762000100000();
    await migration.up(runner);
    assert.match(
      queries[0],
      /ADD COLUMN IF NOT EXISTS is_admin_defined boolean NOT NULL DEFAULT false/,
    );
    assert.match(
      queries[1],
      /is_system OR COALESCE\(created_by_user_id IN \(SELECT id FROM users WHERE role = 'admin'\), false\) WHERE NOT is_admin_defined/,
    );
    assert.match(
      queries[2],
      /sports_catalog_name_idx ON sports \(name\) WHERE is_admin_defined/,
    );
    assert.match(
      queries[3],
      /sports_custom_normalized_idx ON sports \(normalized_name\) WHERE NOT is_admin_defined/,
    );
    await migration.down(runner);
    assert.match(
      queries[4],
      /DROP INDEX IF EXISTS sports_custom_normalized_idx/,
    );
    assert.match(queries[5], /DROP INDEX IF EXISTS sports_catalog_name_idx/);
    assert.match(queries[6], /DROP COLUMN IF EXISTS is_admin_defined/);
    assert.ok(queries.every((q) => !q.includes("DROP TABLE")));
  });
});
