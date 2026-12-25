import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EntityManager, QueryRunner } from "typeorm";
import { ApiException } from "../common/api-exception";
import {
  ActivityFormat,
  EventStatus,
  RegistrationMode,
} from "../events/activity-format";
import {
  SPORT_TEMPLATE_SEEDS,
  SportTemplates1762000500000,
} from "../migrations/1762000500000-SportTemplates";
import { SYSTEM_SPORTS } from "../migrations/1760860800000-AuthRegistration";
import { createTestContext } from "../testing/fixtures";
import { UserRole } from "../users/user-role.enum";
import { SportDto } from "./dto/sport.dto";
import { Sport } from "./sport.entity";
import { SportsService } from "./sports.service";
import { TypeOrmSportsRepository } from "./typeorm-sports.repository";

const status = (expected: number) => (error: unknown) =>
  error instanceof ApiException && error.getStatus() === expected;

describe("C1b: связи и миграция шаблонов", () => {
  it("link переносит все мероприятия и связи организаций без дублей, не меняя содержимое и версии", async () => {
    const { persistence, auth, events } = createTestContext();
    const actor = await persistence.users.create({
      login: "templates",
      name: "Автор",
      passwordHash: "test-hash",
      role: UserRole.User,
    });
    const custom = await persistence.sports.findOrCreateCustom(
      "Падел",
      actor.id,
    );
    for (const [index, sports] of [
      [1, [custom.id, 1]],
      [2, [custom.id]],
    ] as const) {
      await auth.registerOrganization({
        login: `club.templates${index}`,
        name: "Клуб",
        password: "test-passphrase-123",
        organization: {
          name: "Клуб",
          description: "Спортивный клуб",
          sportIds: [...sports],
        },
      });
    }
    for (const state of [EventStatus.Published, EventStatus.Unpublished]) {
      const event = await events.create(
        {
          sportId: 1,
          title: "Встреча",
          description: "Описание",
          location: "Парк",
          latitude: 55.75,
          longitude: 37.61,
          startsAt: "2026-10-20T12:00:00.000Z",
          registrationMode: RegistrationMode.Free,
        },
        { id: actor.id, role: actor.role, sessionId: "test" },
      );
      const stored = persistence.store.state.events.find(
        (item) => item.id === event.id,
      )!;
      stored.sportId = custom.id;
      stored.status = state;
    }
    const before = structuredClone(persistence.store.state.events);
    const service = new SportsService(persistence.sports);
    const queue = await service.listCustomForAdmin({ search: "ПАДЕЛ" });
    assert.equal(queue.total, 1);
    assert.equal(queue.items[0].eventsCount, 2);
    assert.equal(queue.items[0].organizationsCount, 2);
    await service.linkCustom(custom.id, 1);
    assert.deepEqual(
      persistence.store.state.events,
      before.map((event) => ({ ...event, sportId: 1 })),
    );
    assert.ok(
      persistence.store.state.organizations.every(
        (org) => org.sportIds.length === 1 && org.sportIds[0] === 1,
      ),
    );
    assert.equal(await persistence.sports.findById(custom.id), null);
    await assert.rejects(service.linkCustom(custom.id, 1), status(404));
  });

  it("convert сохраняет мероприятия и пустой шаблон варианта; ошибка не меняет состояние", async () => {
    const { persistence, events } = createTestContext();
    const actor = await persistence.users.create({
      login: "converter",
      name: "Автор",
      passwordHash: "test-hash",
      role: UserRole.User,
    });
    const custom = await persistence.sports.findOrCreateCustom("Падел", 1);
    const event = await events.create(
      {
        sportId: 1,
        title: "Встреча",
        description: "Описание",
        location: "Парк",
        latitude: 55.75,
        longitude: 37.61,
        startsAt: "2026-10-20T12:00:00.000Z",
        registrationMode: RegistrationMode.Free,
      },
      { id: actor.id, role: actor.role, sessionId: "test" },
    );
    persistence.store.state.events.find(
      (item) => item.id === event.id,
    )!.sportId = custom.id;
    const eventsBefore = structuredClone(persistence.store.state.events);
    const template = SportDto.fromEntity(custom).template;
    for (const [key, value] of Object.entries(template))
      assert.deepEqual(
        value,
        ["equipment", "roles", "lockedFields"].includes(key) ? [] : null,
      );
    const service = new SportsService(persistence.sports);
    const before = persistence.store.snapshot();
    await assert.rejects(
      service.convertCustom(custom.id, {
        name: "Футбол",
        defaultFormat: ActivityFormat.OpenGroup,
      }),
      status(409),
    );
    assert.deepEqual(persistence.store.snapshot(), before);
    const converted = await service.convertCustom(custom.id, {
      name: "Падел официальный",
      defaultFormat: ActivityFormat.HeadToHead,
      template: { minAge: 16 },
    });
    assert.equal(converted.id, custom.id);
    assert.deepEqual(persistence.store.state.events, eventsBefore);
    assert.equal(converted.template.minAge, 16);
    assert.equal(converted.isAdminDefined, true);
    assert.equal((await service.list("падел"))[0].id, custom.id);
    assert.equal((await service.listCustomForAdmin({})).total, 0);
  });

  it("очередь сохраняет стабильный порядок страниц и допускает удалённого автора", async () => {
    const { persistence } = createTestContext();
    const first = await persistence.sports.findOrCreateCustom("Один", 999);
    const second = await persistence.sports.findOrCreateCustom("Два", 999);
    const service = new SportsService(persistence.sports);
    const page1 = await service.listCustomForAdmin({ page: 1, limit: 1 });
    const page2 = await service.listCustomForAdmin({ page: 2, limit: 1 });
    assert.equal(page1.total, 2);
    assert.equal(page2.total, 2);
    assert.equal(page1.items[0].id, second.id);
    assert.equal(page2.items[0].id, first.id);
    assert.equal(page1.items[0].createdBy, null);
    assert.deepEqual(
      (await service.listCustomForAdmin({ page: 3, limit: 1 })).items,
      [],
    );
  });

  it("TypeORM link выполняет перенос в транзакции и прерывается при ошибке записи", async () => {
    const source = { id: 3, isAdminDefined: false, version: 1 } as Sport;
    const target = { id: 1, isAdminDefined: true } as Sport;
    const calls: string[] = [];
    let rolledBack = false;
    const failure = new Error("write failed");
    const query = {
      where() {
        return this;
      },
      orderBy() {
        return this;
      },
      setLock() {
        return this;
      },
      async getMany() {
        return [target, source];
      },
      async getOne() {
        return { ...source };
      },
    };
    const repository = {
      createQueryBuilder: () => query,
      delete: async () => {
        calls.push("delete sport");
      },
      save: async () => {
        throw failure;
      },
    };
    const manager = {
      getRepository: () => repository,
      query: async (sql: string, parameters: number[]) => {
        assert.deepEqual(parameters, [3, 1]);
        calls.push(sql);
        if (sql.startsWith("INSERT")) throw failure;
      },
      transaction: async (work: (tx: unknown) => Promise<unknown>) => {
        try {
          return await work(manager);
        } catch (error) {
          rolledBack = true;
          throw error;
        }
      },
    } as unknown as EntityManager;
    const sports = new TypeOrmSportsRepository(manager);
    await assert.rejects(sports.linkCustom(3, 1), (error) => error === failure);
    assert.equal(rolledBack, true);
    assert.match(calls[0], /^UPDATE events SET sport_id/);
    assert.match(
      calls[1],
      /ON CONFLICT \(organization_id, sport_id\) DO NOTHING/,
    );
    assert.equal(calls.length, 2);
    rolledBack = false;
    await assert.rejects(
      sports.convertCustom(3, { name: "Новый" }),
      (error) => error === failure,
    );
    assert.equal(rolledBack, true);
  });

  it("миграция описывает 22 шаблона, охраняет настройки и не изменяет существующие мероприятия", async () => {
    const queries: { sql: string; parameters?: unknown[] }[] = [];
    const runner = {
      query: async (sql: string, parameters?: unknown[]) => {
        queries.push({ sql, parameters });
      },
    } as unknown as QueryRunner;
    const migration = new SportTemplates1762000500000();
    await migration.up(runner);
    assert.equal(SPORT_TEMPLATE_SEEDS.length, 22);
    assert.equal(
      new Set(SPORT_TEMPLATE_SEEDS.map((seed) => seed.name)).size,
      22,
    );
    for (const name of SYSTEM_SPORTS)
      assert.ok(SPORT_TEMPLATE_SEEDS.some((seed) => seed.name === name));
    const seeds = queries.filter((query) =>
      query.sql.startsWith("UPDATE sports SET default_registration_mode"),
    );
    assert.equal(seeds.length, 22);
    assert.ok(
      seeds.every(
        (query) =>
          /AND is_admin_defined AND version = 1/.test(query.sql) &&
          /roles = '\[\]'::jsonb/.test(query.sql),
      ),
    );
    const football = seeds.find(
      (query) => query.parameters?.[18] === "футбол",
    )!.parameters!;
    assert.deepEqual(football.slice(1, 5), [10, 14, 2, 7]);
    assert.deepEqual(JSON.parse(football[12] as string), [
      { code: "goalkeeper", name: "Вратарь", defaultCount: 1 },
    ]);
    for (const name of ["киберспорт", "спортивное программирование"]) {
      const seed = seeds.find((query) => query.parameters?.[18] === name)!;
      assert.equal(seed.parameters?.[15], "online");
      assert.deepEqual(JSON.parse(seed.parameters?.[16] as string), [
        "locationType",
      ]);
    }
    const boxing = seeds.find((query) => query.parameters?.[18] === "бокс")!;
    assert.equal(boxing.parameters?.[7], 16);
    assert.deepEqual(JSON.parse(boxing.parameters?.[16] as string), ["minAge"]);
    assert.match(queries[0].sql, /sports_template_levels_check/);
    assert.match(
      queries[0].sql,
      /default_min_participants <= default_max_participants/,
    );
    assert.ok(
      queries.every(
        (query) => !/UPDATE events|DELETE FROM|DROP TABLE/.test(query.sql),
      ),
    );
    await migration.down(runner);
    assert.match(queries.at(-1)!.sql, /DROP COLUMN locked_fields/);
    assert.ok(!queries.at(-1)!.sql.includes("DROP TABLE"));
  });
});
