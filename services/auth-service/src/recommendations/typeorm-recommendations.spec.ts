import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DataSource, EntityManager, QueryRunner } from "typeorm";
import { buildPostgresOptions } from "../config/database.options";
import { FeedbackType } from "./feedback.enums";
import { NotificationType } from "../notifications/notification.entity";
import { TypeOrmNotificationsRepository } from "../notifications/typeorm-notifications.repository";
import { SkillLevel } from "../profiles/profile-enums";
import { TypeOrmCandidatesRepository } from "./typeorm-candidates.repository";
import { TypeOrmFeedbackRepository } from "./typeorm-feedback.repository";
import { TypeOrmRecommendationsRepository } from "./typeorm-recommendations.repository";

interface RecordedQuery {
  sql: string;
  parameters: unknown[];
}

/** EntityManager без БД: записывает SQL и отвечает пустыми строками. */
async function offlineManager(): Promise<{
  dataSource: DataSource;
  manager: EntityManager;
  queries: RecordedQuery[];
}> {
  const dataSource = new DataSource({
    ...buildPostgresOptions(() => undefined),
    migrationsRun: false,
    host: "127.0.0.1",
    port: 1,
  });
  await (
    dataSource as unknown as { buildMetadatas(): Promise<void> }
  ).buildMetadatas();
  const queries: RecordedQuery[] = [];
  const runner = {
    connection: dataSource,
    isTransactionActive: true,
    isReleased: false,
    data: {},
    broadcaster: new Proxy({}, { get: () => () => undefined }),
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
  const manager = dataSource.createEntityManager(runner);
  runner.manager = manager;
  return { dataSource, manager, queries };
}

describe("E2.2: SQL отзывов и пакетного чтения (без БД)", () => {
  it("сущность event_feedback совпадает со схемой миграции", async () => {
    const { dataSource } = await offlineManager();
    const metadata = dataSource.entityMetadatas.find(
      (item) => item.tableName === "event_feedback",
    );
    assert.ok(metadata);
    assert.deepEqual(
      metadata.columns.map((column) => column.databaseName).sort(),
      ["created_at", "event_id", "id", "reason", "type", "user_id"],
    );
    assert.ok(
      metadata.uniques.some(
        (unique) => unique.name === "event_feedback_user_event_type_key",
      ),
    );
  });

  it("save: upsert по (user, event, type) и удаление заменяемых типов", async () => {
    const { manager, queries } = await offlineManager();
    const createdAt = new Date("2026-10-22T07:00:00.000Z");
    await assert.rejects(
      new TypeOrmFeedbackRepository(manager).save(
        {
          userId: 7,
          eventId: 11,
          type: FeedbackType.Liked,
          reason: null,
          createdAt,
        },
        [FeedbackType.Disliked],
      ),
      /не найден после записи/,
    );
    const insert = queries.find((query) => query.sql.startsWith("INSERT"));
    assert.ok(insert);
    assert.match(insert.sql, /INSERT INTO "event_feedback"/);
    assert.match(
      insert.sql,
      /ON CONFLICT \( "user_id", "event_id", "type" \) DO UPDATE SET "reason" = EXCLUDED\."reason", "created_at" = EXCLUDED\."created_at"/,
    );
    assert.ok(insert.parameters.includes(createdAt));
    const remove = queries.find((query) => query.sql.startsWith("DELETE"));
    assert.ok(remove);
    assert.match(remove.sql, /"type" IN \(\$\d+\)/);
    assert.ok(remove.parameters.includes(FeedbackType.Disliked));
  });

  it("listRatings: один запрос только для участника и страницы, без окна давности; пустая страница без SQL", async () => {
    const { manager, queries } = await offlineManager();
    const repository = new TypeOrmFeedbackRepository(manager);
    assert.deepEqual(await repository.listRatings(7, []), new Map());
    assert.equal(queries.length, 0);
    assert.deepEqual(await repository.listRatings(7, [11, 12]), new Map());
    assert.equal(queries.length, 1);
    assert.match(queries[0].sql, /"user_id" = \$1/);
    assert.match(queries[0].sql, /"event_id" IN \(\$2, \$3\)/);
    assert.match(queries[0].sql, /"type" IN \(\$4, \$5\)/);
    assert.doesNotMatch(queries[0].sql, /"created_at" >=/);
    assert.deepEqual(queries[0].parameters, [7, 11, 12, "liked", "disliked"]);
  });

  it("listForScoring: один запрос с JOIN мероприятия, окно по created_at", async () => {
    const { manager, queries } = await offlineManager();
    const since = new Date("2026-07-24T07:00:00.000Z");
    assert.deepEqual(
      await new TypeOrmFeedbackRepository(manager).listForScoring(7, since),
      [],
    );
    assert.equal(queries.length, 1);
    assert.match(queries[0].sql, /INNER JOIN "events" "e"/);
    assert.match(queries[0].sql, /"e"\."sport_id"/);
    assert.match(queries[0].sql, /"e"\."starts_at"/);
    assert.match(queries[0].sql, /"f"\."created_at" >= \$2/);
    assert.deepEqual(queries[0].parameters, [7, since]);
  });

  it("пакетное чтение: по запросу на вид данных, пустой список — без SQL", async () => {
    const { manager, queries } = await offlineManager();
    const repository = new TypeOrmRecommendationsRepository(manager);
    assert.deepEqual(await repository.listConfirmedSeats([]), []);
    assert.deepEqual(await repository.listViewerParticipations(7, []), []);
    assert.deepEqual(await repository.listBannedEventIds(7, []), []);
    assert.equal(queries.length, 0);

    await repository.listConfirmedSeats([1, 2, 3]);
    await repository.listViewerParticipations(7, [1, 2]);
    await repository.listBannedEventIds(7, [1, 2]);
    assert.equal(queries.length, 3);
    assert.match(queries[0].sql, /FROM "event_participations"/);
    assert.match(queries[0].sql, /"event_id" IN \(\$1, \$2, \$3\)/);
    assert.ok(queries[0].parameters.includes("confirmed"));
    assert.match(queries[1].sql, /"user_id" = \$1/);
    assert.match(queries[2].sql, /FROM "event_bans"/);
    assert.deepEqual(queries[2].parameters, [7, 1, 2]);
  });

  it("E3 кандидаты: один запрос, исключения, && по удобному времени, порядок по баллам и лимит", async () => {
    const { manager, queries } = await offlineManager();
    await new TypeOrmCandidatesRepository(manager).listCandidates({
      eventId: 11,
      sportId: 1,
      organizerUserId: 5,
      levels: [SkillLevel.Intermediate, SkillLevel.Advanced],
      roleCodes: ["goalkeeper"],
      eventIntervals: [{ from: 7560.5, to: 7650.25 }],
      limit: 200,
    });
    assert.equal(queries.length, 1);
    const [query] = queries;
    assert.match(query.sql, /FROM user_sport_interests i/);
    assert.match(query.sql, /u\.role = 'user'/);
    assert.match(query.sql, /FROM event_participations ep/);
    assert.match(query.sql, /FROM event_bans b/);
    assert.match(query.sql, /f\.type = 'not_interested'/);
    assert.match(query.sql, /p\.preferred_time_ranges && \$6::int4multirange/);
    assert.match(query.sql, /i\.role_codes \?\| \$5::text\[\]/);
    assert.match(query.sql, /oe\.organizer_user_id = \$3/);
    assert.match(query.sql, /LIMIT \$11$/);
    assert.deepEqual(query.parameters, [
      11,
      1,
      5,
      ["intermediate", "advanced"],
      ["goalkeeper"],
      "{[7560,7651)}",
      40,
      30,
      20,
      10,
      200,
    ]);
  });

  it("E3 кандидаты: строки переводятся в профиль с разобранным удобным временем", async () => {
    const manager = {
      query: async () => [
        {
          user_id: "7",
          name: "Вратарь",
          level: "intermediate",
          role_codes: ["goalkeeper"],
          preferred_time_ranges: "{[7560,7920),[9000,9360)}",
          attended_organizer: true,
        },
      ],
    } as unknown as EntityManager;
    assert.deepEqual(
      await new TypeOrmCandidatesRepository(manager).listCandidates({
        eventId: 1,
        sportId: 1,
        organizerUserId: 2,
        levels: [],
        roleCodes: [],
        eventIntervals: [],
        limit: 10,
      }),
      [
        {
          userId: 7,
          name: "Вратарь",
          level: "intermediate",
          roleCodes: ["goalkeeper"],
          preferredTimeRanges: [
            { from: 7560, to: 7920 },
            { from: 9000, to: 9360 },
          ],
          attendedOrganizer: true,
        },
      ],
    );
  });

  it("E3 повтор приглашения: уведомление ищется по получателю, типу и payload.eventId", async () => {
    const { manager, queries } = await offlineManager();
    assert.equal(
      await new TypeOrmNotificationsRepository(manager).existsForEvent(
        7,
        NotificationType.InvitationReceived,
        11,
      ),
      false,
    );
    assert.equal(queries.length, 1);
    assert.match(queries[0].sql, /FROM "notifications"/);
    assert.match(
      queries[0].sql,
      /"notification"\."payload" ->> 'eventId' = \$3/,
    );
    assert.deepEqual(queries[0].parameters, [7, "invitation_received", "11"]);
  });
});
