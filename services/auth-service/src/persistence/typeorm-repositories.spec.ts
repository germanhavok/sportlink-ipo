import assert from "node:assert/strict";
import { Logger } from "@nestjs/common";
import { before, describe, it } from "node:test";
import { DataSource, EntityManager, QueryRunner } from "typeorm";
import { TypeOrmSessionsRepository } from "../auth/typeorm-sessions.repository";
import { buildPostgresOptions } from "../config/database.options";
import { OrganizationStatus } from "../organizations/organization-status.enum";
import { TypeOrmOrganizationsRepository } from "../organizations/typeorm-organizations.repository";
import { TypeOrmSportsRepository } from "../sports/typeorm-sports.repository";
import { UserRole } from "../users/user-role.enum";
import { TypeOrmUsersRepository } from "../users/typeorm-users.repository";
import { TypeOrmEventsRepository } from "../events/typeorm-events.repository";
import {
  createTypeOrmRepositories,
  TypeOrmTransactionRunner,
} from "./typeorm-persistence";
import { TypeOrmPushTokensRepository } from "../push/typeorm-push-tokens.repository";
import { TypeOrmProfilesRepository } from "../profiles/typeorm-profiles.repository";
import { TypeOrmNotificationsRepository } from "../notifications/typeorm-notifications.repository";
import { Notification } from "../notifications/notification.entity";
import { EventSort, EventDateOrder } from "../events/events.types";
import { SkillLevel } from "../profiles/profile-enums";

interface RecordedQuery {
  sql: string;
  parameters: unknown[];
}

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
  const manager = dataSource.createEntityManager(runner);
  runner.manager = manager;
  return { dataSource, manager, queries };
}

describe("TypeORM: сущности и SQL репозиториев (без БД)", () => {
  let dataSource: DataSource;
  let manager: EntityManager;
  let queries: RecordedQuery[];

  before(async () => {
    ({ dataSource, manager, queries } = await offlineManager());
  });

  it("очередь вариантов генерирует независимые счётчики, экранированный поиск и стабильную пагинацию", async () => {
    queries.length = 0;
    assert.deepEqual(
      await new TypeOrmSportsRepository(manager).listCustomForAdmin({
        page: 2,
        limit: 5,
        search: "%_",
      }),
      { items: [], total: 0 },
    );
    const sql = queries.map((query) => query.sql).join("\n");
    assert.match(sql, /LEFT JOIN "users"/);
    assert.match(sql, /SELECT count\(\*\)::int FROM events/);
    assert.match(sql, /SELECT count\(\*\)::int FROM organization_sports/);
    assert.match(sql, /LIMIT 5 OFFSET 5/);
    assert.ok(queries.some((query) => query.parameters.includes("%\\%\\_%")));
  });

  it("F-ADM5: период модерации попадает в SQL страницы и total с параметрами", async () => {
    queries.length = 0;
    const moderatedFrom = new Date("2026-10-18T12:00:00Z");
    const moderatedTo = new Date("2026-10-19T12:00:00Z");
    await new TypeOrmEventsRepository(manager).listForAdmin({
      moderatedFrom,
      moderatedTo,
      page: 1,
      limit: 1,
    });
    const filtered = queries.filter(({ sql }) => /FROM "events" "e"/.test(sql));
    assert.equal(filtered.length, 2);
    for (const query of filtered) {
      assert.match(query.sql, /"e"\."moderated_at" >= \$\d+/);
      assert.match(query.sql, /"e"\."moderated_at" < \$\d+/);
      assert.ok(query.parameters.includes(moderatedFrom));
      assert.ok(query.parameters.includes(moderatedTo));
    }
    assert.ok(filtered.some(({ sql }) => /LIMIT 1/.test(sql)));
    assert.ok(filtered.some(({ sql }) => /COUNT/.test(sql)));
  });

  it("сортирует административные страницы по началу и id, ограничивает период до LIMIT и COUNT", async () => {
    const from = new Date("2026-10-21T00:00:00Z");
    const to = new Date("2026-12-22T00:00:00Z");
    for (const dateOrder of [EventDateOrder.Asc, EventDateOrder.Desc]) {
      queries.length = 0;
      await new TypeOrmEventsRepository(manager).listForAdmin({
        from,
        to,
        dateOrder,
        page: 2,
        limit: 5,
      });
      const filtered = queries.filter(({ sql }) =>
        /FROM "events" "e"/.test(sql),
      );
      assert.equal(filtered.length, 2);
      for (const query of filtered) {
        assert.match(query.sql, /"e"\."starts_at" >= \$\d+/);
        assert.match(query.sql, /"e"\."starts_at" < \$\d+/);
        assert.ok(query.parameters.includes(from));
        assert.ok(query.parameters.includes(to));
      }
      const page = filtered.find(({ sql }) => /LIMIT 5 OFFSET 5/.test(sql));
      assert.ok(page);
      assert.match(
        page.sql,
        new RegExp(
          `ORDER BY "e"\\."starts_at" ${dateOrder.toUpperCase()}, "e"\\."id" ${dateOrder.toUpperCase()}`,
        ),
      );
      assert.ok(filtered.some(({ sql }) => /COUNT/.test(sql)));
    }
  });

  it("группа строго фильтрует страницу и total до пагинации и загружается связью", async () => {
    queries.length = 0;
    await new TypeOrmEventsRepository(manager).list({
      page: 2,
      limit: 5,
      specialGroupId: 7,
      search: "зарядка",
    });
    const eventQueries = queries.filter(({ sql }) =>
      /FROM "events" "e"/.test(sql),
    );
    assert.equal(eventQueries.length, 2);
    for (const query of eventQueries) {
      assert.match(query.sql, /"e"\."special_group_id" = \$\d+/);
      assert.ok(query.parameters.includes(7));
      assert.ok(query.parameters.includes("%зарядка%"));
    }
    assert.ok(eventQueries.some(({ sql }) => /COUNT/.test(sql)));
    const page = eventQueries.find(({ sql }) => /LIMIT 5 OFFSET 5/.test(sql));
    assert.ok(page);
    queries.length = 0;
    await new TypeOrmEventsRepository(manager).findById(7);
    assert.ok(
      queries.some(({ sql }) => /LEFT JOIN "special_groups"/.test(sql)),
    );
  });

  it("B3: геофильтр, уровни, счётчики и сортировка выполняются в SQL до LIMIT", async () => {
    queries.length = 0;
    await new TypeOrmEventsRepository(manager).list({
      page: 2,
      limit: 5,
      level: SkillLevel.Intermediate,
      beginnerFriendly: false,
      hasSpots: true,
      near: { latitude: 55.75, longitude: 37.61 },
      radiusKm: 3,
      sort: EventSort.Distance,
    });
    const sql = queries.map((q) => q.sql).join("\n");
    assert.match(sql, /asin\(sqrt\(LEAST/);
    assert.match(sql, /"e"\."latitude" IS NOT NULL/);
    assert.match(sql, /array_position/);
    assert.match(sql, /'beginner','intermediate','advanced'/);
    assert.match(sql, /event_participations/);
    assert.match(sql, /p.status = 'confirmed'/);
    assert.match(sql, /"e"\."location_type" = \$\d+ OR/);
    assert.match(sql, /ORDER BY "distanceKm" ASC NULLS LAST/);
    assert.match(sql, /LIMIT 5 OFFSET 5/);
    assert.ok(
      queries.some(
        (q) =>
          q.parameters.includes(55.75) &&
          q.parameters.includes(37.61) &&
          q.parameters.includes(3),
      ),
    );
    assert.ok(
      queries.some(
        (q) =>
          q.parameters.includes(false) && q.parameters.includes("intermediate"),
      ),
    );
    for (const table of ["event_teams", "event_role_slots"])
      assert.ok(dataSource.entityMetadatas.some((m) => m.tableName === table));
  });

  it("таблицы и колонки сущностей совпадают со схемой миграции", () => {
    const columns = (table: string) =>
      dataSource.entityMetadatas
        .find((metadata) => metadata.tableName === table)
        ?.columns.map((column) => column.databaseName)
        .sort();
    assert.deepEqual(columns("users"), [
      "created_at",
      "id",
      "login",
      "name",
      "password_hash",
      "role",
      "updated_at",
    ]);
    assert.deepEqual(columns("sports"), [
      "allow_late_join_default",
      "beginner_friendly_default",
      "created_at",
      "created_by_user_id",
      "default_conditions",
      "default_duration_minutes",
      "default_format",
      "default_level_max",
      "default_level_min",
      "default_location_type",
      "default_max_age",
      "default_max_participants",
      "default_min_age",
      "default_min_participants",
      "default_registration_mode",
      "default_team_count",
      "default_team_size",
      "equipment",
      "id",
      "is_admin_defined",
      "is_popular",
      "is_system",
      "locked_fields",
      "name",
      "normalized_name",
      "roles",
      "version",
    ]);
    assert.deepEqual(columns("organizations"), [
      "account_id",
      "city",
      "contact_email",
      "contact_phone",
      "created_at",
      "description",
      "id",
      "name",
      "rejection_reason",
      "reviewed_at",
      "reviewed_by_user_id",
      "status",
      "updated_at",
      "website",
    ]);
    assert.deepEqual(columns("organization_sports"), [
      "organization_id",
      "sport_id",
    ]);
    assert.deepEqual(columns("auth_sessions"), [
      "created_at",
      "expires_at",
      "id",
      "last_used_at",
      "revoked_at",
      "user_id",
    ]);
  });

  it("общая фабрика подключает события к переданному EntityManager со связями", async () => {
    queries.length = 0;
    const repositories = createTypeOrmRepositories(manager);
    assert.ok(repositories.events instanceof TypeOrmEventsRepository);
    assert.equal(await repositories.events.findPublic(42), null);
    assert.ok(queries.length > 0);
    const sql = queries.map((query) => query.sql).join("\n");
    assert.match(sql, /FROM "events"/);
    assert.match(sql, /JOIN "sports"/);
    assert.match(sql, /JOIN "users"/);
    assert.deepEqual(queries[0].parameters, [42, "published"]);
  });

  it("B2.2: сначала блокирует только строку события, затем читает связи", async () => {
    queries.length = 0;
    await createTypeOrmRepositories(manager).events.findById(42, true);
    assert.match(
      queries[0].sql,
      /FROM "events" "e" WHERE "e"\."id" = \$1 FOR UPDATE$/,
    );
    assert.doesNotMatch(queries[0].sql, /JOIN/);
    assert.deepEqual(queries[0].parameters, [42]);
    assert.ok(
      queries.slice(1).some(({ sql }) => sql.includes('JOIN "sports"')),
    );
  });

  it("B2.3: профиль состава выбирается одним запросом с ограничением вида спорта и списка пользователей", async () => {
    queries.length = 0;
    const repository = createTypeOrmRepositories(manager).participations;
    assert.deepEqual(await repository.participantProfiles([], 42), []);
    assert.equal(queries.length, 0);
    await repository.participantProfiles([7, 8], 42);
    assert.equal(queries.length, 1);
    const { sql, parameters } = queries[0];
    assert.match(sql, /s.id = \$2 AND s.is_admin_defined/);
    assert.match(sql, /i.user_id = u.id AND i.sport_id = s.id/);
    assert.match(sql, /u.id = ANY\(\$1::int\[\]\)/);
    assert.doesNotMatch(sql, /login|password_hash/);
    assert.deepEqual(parameters, [[7, 8], 42]);
  });

  it("B2.2: публичный состав выбирает только имена confirmed, scope фильтруется в SQL", async () => {
    queries.length = 0;
    const repository = createTypeOrmRepositories(manager).participations;
    await repository.listConfirmed(42);
    assert.match(queries[0].sql, /JOIN "users"/);
    assert.match(queries[0].sql, /"name"/);
    assert.doesNotMatch(
      queries[0].sql,
      /"login"|"password_hash"|"message"|"answer"/,
    );
    assert.deepEqual(queries[0].parameters, [42, "confirmed"]);
    queries.length = 0;
    const now = new Date("2026-10-19T12:00:00Z");
    await repository.list({ userId: 7, scope: "past", now, page: 2, limit: 5 });
    const sql = queries.map((q) => q.sql).join("\n");
    assert.match(
      sql,
      /COALESCE\("e"\."ends_at", "e"\."starts_at" \+ INTERVAL '60 minutes'\) <=/,
    );
    assert.match(sql, /LIMIT 5 OFFSET 5/);
    assert.ok(
      queries.some(
        (q) => q.parameters.includes(7) && q.parameters.includes(now),
      ),
    );
  });

  it("поиск по логину не зависит от регистра, список пользователей экранирует LIKE", async () => {
    queries.length = 0;
    await new TypeOrmUsersRepository(manager).findByLogin("Ivan");
    assert.match(queries[0].sql, /WHERE lower\("u"\."login"\) = \$1/);
    assert.deepEqual(queries[0].parameters, ["ivan"]);

    queries.length = 0;
    await new TypeOrmUsersRepository(manager).list({
      page: 2,
      limit: 10,
      search: "a%b_",
      role: UserRole.User,
    });
    const select = queries.find(({ sql }) => sql.includes("LIMIT"));
    assert.ok(select);
    assert.match(
      select.sql,
      /ORDER BY "u"\."created_at" DESC, "u"\."id" DESC LIMIT 10 OFFSET 10/,
    );
    assert.deepEqual(select.parameters, ["%a\\%b\\_%", "user"]);
  });

  it("справочник сортируется: системные, затем по названию", async () => {
    queries.length = 0;
    await new TypeOrmSportsRepository(manager).listCatalog("тен");
    assert.match(queries[0].sql, /"s"\."is_admin_defined" = \$1/);
    assert.deepEqual(queries[0].parameters, [true, "%тен%"]);
    assert.match(
      queries[0].sql,
      /"s"\."normalized_name" LIKE \$2 ORDER BY "s"\."is_system" DESC, "s"\."name" ASC/,
    );
  });

  it("свои варианты и карточка справочника явно фильтруют флаг", async () => {
    const repository = new TypeOrmSportsRepository(manager);
    queries.length = 0;
    await repository.listCustom("a%_");
    assert.match(queries[0].sql, /"s"\."is_admin_defined" = \$1/);
    assert.deepEqual(queries[0].parameters, [false, "%a\\%\\_%"]);
    queries.length = 0;
    await repository.findCatalogById(42);
    assert.match(queries[0].sql, /"is_admin_defined" = \$2/);
    assert.deepEqual(queries[0].parameters, [42, true]);
  });

  it("админский список: pending первыми, затем по дате создания; публичный — только approved", async () => {
    const repository = new TypeOrmOrganizationsRepository(manager);
    queries.length = 0;
    await repository.listForAdmin({ page: 3, limit: 5 });
    const adminSelect = queries.find(({ sql }) => sql.includes("LIMIT"));
    assert.ok(adminSelect);
    assert.match(
      adminSelect.sql,
      /ORDER BY CASE WHEN "o"\."status" = 'pending' THEN 0 ELSE 1 END ASC, "o"\."created_at" DESC, "o"\."id" DESC LIMIT 5 OFFSET 10/,
    );

    queries.length = 0;
    await repository.listPublic({ page: 1, limit: 20, sportId: 3 });
    const publicSelect = queries.find(({ sql }) => sql.includes("LIMIT"));
    assert.ok(publicSelect);
    assert.match(publicSelect.sql, /"o"\."status" = \$1/);
    assert.match(publicSelect.sql, /os\.sport_id = \$2/);
    assert.deepEqual(publicSelect.parameters, [OrganizationStatus.Approved, 3]);
  });

  it("блокировка строки организации и условный отзыв сессии", async () => {
    queries.length = 0;
    await new TypeOrmOrganizationsRepository(manager).findById(5, {
      forUpdate: true,
    });
    assert.match(
      queries[0].sql,
      /FROM "organizations" "o" WHERE "o"\."id" = \$1 FOR UPDATE$/,
    );

    queries.length = 0;
    await new TypeOrmSessionsRepository(manager).revoke(
      "0f8fad5b-d9cb-469f-a165-70867728950e",
      new Date(0),
    );
    assert.match(
      queries[0].sql,
      /UPDATE "auth_sessions" SET "revoked_at" = \$1 WHERE \("id" = \$2 AND "revoked_at" IS NULL\)/,
    );
  });

  it("профиль: колонки сущностей и upsert только переданных полей", async () => {
    const columns = (table: string) =>
      dataSource.entityMetadatas
        .find((metadata) => metadata.tableName === table)
        ?.columns.map((column) => column.databaseName)
        .sort();
    assert.deepEqual(columns("user_profiles"), [
      "event_reminder_1h_enabled",
      "event_reminder_24h_enabled",
      "is_public",
      "onboarding_completed_at",
      "preferred_special_group_ids",
      "preferred_time_ranges",
      "search_radius_km",
      "updated_at",
      "user_id",
    ]);
    assert.deepEqual(columns("user_sport_interests"), [
      "level",
      "role_codes",
      "sport_id",
      "user_id",
    ]);

    const repository = new TypeOrmProfilesRepository(manager);
    const now = new Date("2026-10-19T12:00:00.000Z");

    queries.length = 0;
    await assert.rejects(
      repository.saveProfile(
        7,
        {
          preferredTimeRanges: [
            { from: 7560, to: 7920 },
            { from: 9000, to: 9360 },
          ],
        },
        now,
      ),
    );
    assert.match(queries[0].sql, /ON CONFLICT \(user_id\) DO UPDATE SET/);
    assert.match(queries[0].sql, /\$3::int4multirange/);
    assert.match(queries[0].sql, /preferred_time_ranges = EXCLUDED/);
    assert.doesNotMatch(queries[0].sql, /search_radius_km = EXCLUDED/);
    assert.doesNotMatch(queries[0].sql, /onboarding_completed_at =/);
    assert.deepEqual(queries[0].parameters, [
      7,
      null,
      "{[7560,7920),[9000,9360)}",
      null,
      now,
      true,
      true,
      false,
      [],
    ]);

    queries.length = 0;
    await assert.rejects(
      repository.saveProfile(7, { onboardingCompleted: true }, now),
    );
    assert.match(
      queries[0].sql,
      /onboarding_completed_at = COALESCE\(user_profiles\.onboarding_completed_at, EXCLUDED\.onboarding_completed_at\)/,
    );

    queries.length = 0;
    await assert.rejects(
      repository.saveProfile(7, { eventReminder24hEnabled: false }, now),
    );
    assert.match(queries[0].sql, /event_reminder_24h_enabled = EXCLUDED/);
    assert.doesNotMatch(queries[0].sql, /event_reminder_1h_enabled = EXCLUDED/);
    assert.deepEqual(queries[0].parameters.slice(5, 7), [false, true]);
    assert.doesNotMatch(queries[0].sql, /is_public = EXCLUDED/);
    queries.length = 0;
    await assert.rejects(
      repository.saveProfile(7, { eventReminder1hEnabled: false }, now),
    );
    assert.match(queries[0].sql, /event_reminder_1h_enabled = EXCLUDED/);
    assert.doesNotMatch(
      queries[0].sql,
      /event_reminder_24h_enabled = EXCLUDED/,
    );
    assert.deepEqual(queries[0].parameters.slice(5, 7), [true, false]);
    assert.doesNotMatch(queries[0].sql, /is_public = EXCLUDED/);

    queries.length = 0;
    await assert.rejects(repository.saveProfile(7, { isPublic: true }, now));
    assert.match(queries[0].sql, /is_public = EXCLUDED/);
    assert.doesNotMatch(
      queries[0].sql,
      /event_reminder_\dh_enabled = EXCLUDED/,
    );
    assert.deepEqual(queries[0].parameters.slice(5), [true, true, true, []]);
    assert.doesNotMatch(
      queries[0].sql,
      /preferred_special_group_ids = EXCLUDED/,
    );

    queries.length = 0;
    await assert.rejects(
      repository.saveProfile(7, { preferredSpecialGroupIds: [] }, now),
    );
    assert.match(queries[0].sql, /preferred_special_group_ids = EXCLUDED/);
    assert.match(queries[0].sql, /\$9::integer\[\]/);
    assert.doesNotMatch(queries[0].sql, /is_public = EXCLUDED/);
    assert.doesNotMatch(
      queries[0].sql,
      /event_reminder_\d+h_enabled = EXCLUDED/,
    );
    assert.deepEqual(queries[0].parameters.at(-1), []);

    queries.length = 0;
    await repository.saveInterest(7, 3, { level: SkillLevel.Advanced });
    assert.match(
      queries[0].sql,
      /ON CONFLICT \(user_id, sport_id\) DO UPDATE SET level = EXCLUDED\.level$/,
    );
    assert.deepEqual(queries[0].parameters, [7, 3, "advanced", "[]"]);

    queries.length = 0;
    await repository.saveInterest(7, 3, {});
    assert.match(queries[0].sql, /DO NOTHING$/);

    queries.length = 0;
    await repository.listInterests(7);
    assert.match(queries[0].sql, /JOIN sports s ON s\.id = i\.sport_id/);
    assert.deepEqual(queries[0].parameters, [7]);
  });
});

it("уведомления: SQL ограничен владельцем и непрочитанными строками", async () => {
  const { manager, queries } = await offlineManager();
  const repository = new TypeOrmNotificationsRepository(manager);
  assert.ok(
    createTypeOrmRepositories(manager).notifications instanceof
      TypeOrmNotificationsRepository,
  );
  const metadata = manager.connection.getMetadata(Notification);
  assert.ok(
    metadata.indices.some((index) => index.where === "read_at IS NULL"),
  );
  await repository.list({ userId: 7, unreadOnly: true, page: 2, limit: 5 });
  const select = queries.find((query) => query.sql.startsWith("SELECT"));
  assert.ok(select);
  assert.match(select.sql, /"user_id" = \$1/);
  assert.match(select.sql, /"read_at" IS NULL/);
  assert.match(select.sql, /"created_at" DESC, .*"id" DESC/);
  assert.match(select.sql, /LIMIT 5 OFFSET 5/);
  assert.deepEqual(select.parameters, [7]);
  queries.length = 0;
  await repository.unreadCount(7);
  assert.match(queries[0].sql, /"user_id" = \$1/);
  assert.match(queries[0].sql, /"read_at" IS NULL/);
  assert.deepEqual(queries[0].parameters, [7]);
  queries.length = 0;
  const at = new Date("2026-10-19T12:00:00.000Z");
  await repository.markRead(7, [11, 12], at);
  assert.match(queries[0].sql, /UPDATE "notifications" SET "read_at" = \$1/);
  assert.match(queries[0].sql, /"user_id" = \$2/);
  assert.match(queries[0].sql, /"read_at" IS NULL/);
  assert.match(queries[0].sql, /"id" IN \(\$3, \$4\)/);
  assert.deepEqual(queries[0].parameters, [at, 7, 11, 12]);
  queries.length = 0;
  await repository.markRead(7, [], at);
  await repository.createMany([]);
  assert.equal(queries.length, 0);
  await repository.markRead(7, undefined, at);
  assert.match(queries[0].sql, /"user_id" = \$2 AND "read_at" IS NULL/);
  assert.doesNotMatch(queries[0].sql, /"id" IN/);
  assert.deepEqual(queries[0].parameters, [at, 7]);
});

describe("пуш-токены и afterCommit в TypeORM (без БД)", () => {
  it("фабрика подключает репозиторий пуш-токенов, afterCommit вне транзакции выполняется сразу", async () => {
    const { manager } = await offlineManager();
    const repositories = createTypeOrmRepositories(manager);
    assert.ok(repositories.pushTokens instanceof TypeOrmPushTokensRepository);
    let calls = 0;
    repositories.afterCommit(() => {
      calls += 1;
    });
    assert.equal(calls, 1);
  });

  it("колонки сущности совпадают со схемой миграции", async () => {
    const { dataSource } = await offlineManager();
    assert.deepEqual(
      dataSource.entityMetadatas
        .find((metadata) => metadata.tableName === "push_tokens")
        ?.columns.map((column) => column.databaseName)
        .sort(),
      ["created_at", "session_id", "token", "updated_at", "user_id"],
    );
  });

  it("активные токены отбираются в SQL по неотозванным и неистёкшим сессиям получателей", async () => {
    const { manager, queries } = await offlineManager();
    const repository = new TypeOrmPushTokensRepository(manager);
    const now = new Date("2026-10-19T12:00:00.000Z");
    assert.deepEqual(await repository.findActiveTokens([], now), []);
    assert.equal(queries.length, 0);
    await repository.findActiveTokens([7, 8], now);
    assert.equal(queries.length, 1);
    const [{ sql, parameters }] = queries;
    assert.match(
      sql,
      /INNER JOIN "auth_sessions" "session" ON "session"\."id" = "push"\."session_id" AND "session"\."user_id" = "push"\."user_id"/,
    );
    assert.match(sql, /"push"\."user_id" IN \(\$1, \$2\)/);
    assert.match(sql, /"session"\."revoked_at" IS NULL/);
    assert.match(sql, /"session"\."expires_at" > \$3/);
    assert.deepEqual(parameters, [7, 8, now]);
  });

  it("upsert отвязывает токен от других сессий и обновляет строку своей сессии", async () => {
    const { manager, queries } = await offlineManager();
    (manager.queryRunner as unknown as { broadcaster: unknown }).broadcaster =
      new Proxy({}, { get: () => async () => undefined });
    const repository = new TypeOrmPushTokensRepository(manager);
    const at = new Date("2026-10-19T12:00:00.000Z");
    await repository.upsert({ sessionId: "s-1", userId: 7, token: "t1" }, at);
    const sql = queries.map((query) => query.sql);
    const deleteIndex = sql.findIndex((item) => item.startsWith("DELETE"));
    const insertIndex = sql.findIndex((item) => item.startsWith("INSERT"));
    assert.ok(deleteIndex >= 0 && insertIndex > deleteIndex, sql.join("\n"));
    assert.match(sql[deleteIndex], /"token" = \$1 AND "session_id" != \$2/);
    assert.deepEqual(queries[deleteIndex].parameters, ["t1", "s-1"]);
    assert.match(
      sql[insertIndex],
      /ON CONFLICT \( "session_id" \) DO UPDATE SET "user_id" = EXCLUDED\."user_id", "token" = EXCLUDED\."token", "updated_at" = EXCLUDED\."updated_at"/,
    );
    assert.doesNotMatch(sql[insertIndex], /"created_at" = EXCLUDED/);
  });

  it("удаление токенов: пустой список без запроса, иначе IN по токенам", async () => {
    const { manager, queries } = await offlineManager();
    const repository = new TypeOrmPushTokensRepository(manager);
    await repository.deleteTokens([]);
    assert.equal(queries.length, 0);
    await repository.deleteTokens(["a", "b"]);
    await repository.deleteBySession("s-1");
    const deletes = queries.filter(({ sql }) => sql.startsWith("DELETE"));
    assert.match(deletes[0].sql, /"token" IN \(\$1, \$2\)/);
    assert.deepEqual(deletes[0].parameters, ["a", "b"]);
    assert.match(deletes[1].sql, /"session_id" = \$1/);
    assert.deepEqual(deletes[1].parameters, ["s-1"]);
  });

  it("TypeOrmTransactionRunner выполняет afterCommit после фиксации и отбрасывает при откате", async () => {
    const { manager } = await offlineManager();
    const events: string[] = [];
    const dataSource = {
      transaction: async <T>(
        isolation: string,
        work: (m: EntityManager) => Promise<T>,
      ) => {
        assert.equal(isolation, "READ COMMITTED");
        const result = await work(manager);
        events.push("commit");
        return result;
      },
    } as unknown as DataSource;
    const runner = new TypeOrmTransactionRunner(dataSource);
    const originalError = Logger.prototype.error;
    Logger.prototype.error = () => undefined;

    const result = await runner
      .run(async (tx) => {
        assert.ok(tx.pushTokens instanceof TypeOrmPushTokensRepository);
        tx.afterCommit(() => events.push("first"));
        tx.afterCommit(() => {
          throw new Error("Сбой эффекта");
        });
        tx.afterCommit(() => events.push("second"));
        events.push("work-end");
        return 42;
      })
      .finally(() => {
        Logger.prototype.error = originalError;
      });

    assert.equal(result, 42);
    assert.deepEqual(events, ["work-end", "commit", "first", "second"]);

    events.length = 0;
    await assert.rejects(
      runner.run(async (tx) => {
        tx.afterCommit(() => events.push("rolled-back"));
        throw new Error("Откат");
      }),
      /Откат/,
    );
    assert.deepEqual(events, []);
  });
});
