import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mock, TestContext } from "node:test";
import { DataSource, EntityManager } from "typeorm";
import { NotificationType } from "../notifications/notification.entity";
import { notificationText } from "../notifications/notification-texts";
import { TypeOrmTransactionRunner } from "../persistence/typeorm-persistence";
import { TypeOrmEventsRepository } from "../events/typeorm-events.repository";
import { TypeOrmProfilesRepository } from "../profiles/typeorm-profiles.repository";
import { EventReminderFoundation1792482014610 } from "../migrations/1792482014610-EventReminderFoundation";
import { EventRemindersService } from "../event-reminders/event-reminders.service";
import {
  ReminderEvent,
  ReminderHours,
} from "../event-reminders/event-reminders.repository";
import { TypeOrmEventRemindersRepository } from "../event-reminders/typeorm-event-reminders.repository";

function content(event: ReminderEvent, hours: ReminderHours = 24) {
  const type =
    hours === 24
      ? NotificationType.EventReminder24h
      : NotificationType.EventReminder1h;
  return {
    type,
    location: event.location,
    ...notificationText(type, {
      eventTitle: event.title,
      startsAt: event.startsAt.toISOString(),
      location: event.location,
    }),
  };
}

/** Проверяет runtime на той же защищённой disposable БД после миграций существующего HTTP harness. */
export async function checkEventRemindersPostgres(
  t: TestContext,
  db: DataSource,
): Promise<void> {
  const target = new URL(process.env.AUTH_EVENTS_TEST_DATABASE_URL!);
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(target.hostname));
  assert.ok(target.pathname.endsWith("_test"));
  await t.test(
    "PG migrations: reminder up/down preserves post types and normal notification inserts",
    async () => {
      const runner = db.createQueryRunner();
      await runner.connect();
      await runner.startTransaction();
      try {
        await runner.query("SET LOCAL search_path = pg_temp, public");
        for (const table of ["user_profiles", "events", "notifications"]) {
          await runner.query(
            `CREATE TEMP TABLE ${table} (LIKE public.${table} INCLUDING ALL) ON COMMIT DROP`,
          );
        }
        const insert = (type: NotificationType) =>
          runner.query(
            "INSERT INTO notifications (user_id, type, title, body) VALUES (1, $1, 'Synthetic migration test', 'Fixture')",
            [type],
          );
        await insert(NotificationType.PostPublished);
        await insert(NotificationType.PostHidden);
        const migration = new EventReminderFoundation1792482014610();
        await migration.down(runner);
        await insert(NotificationType.PostPublished);
        await insert(NotificationType.PostHidden);
        await migration.up(runner);
        for (const type of Object.values(NotificationType)) await insert(type);
        const [{ count }] = await runner.query(
          "SELECT count(*)::int AS count FROM notifications WHERE dedup_key IS NULL",
        );
        assert.equal(count, 4 + Object.values(NotificationType).length);
        const history: { name: string }[] = await runner.query(
          "SELECT name FROM public.migrations ORDER BY timestamp",
        );
        assert.equal(history.at(-1)?.name, migration.constructor.name);
        assert.ok(
          history.some((row) => row.name === "PostsSubscriptions1762001300000"),
        );
        assert.ok(
          history.some((row) => row.name === "PushTokens1762001400000"),
        );
        for (const name of [
          "SpecialGroups1762001500000",
          "SportCatalog1762001600000",
          "SportCatalogDemoEvents1762001700000",
        ]) {
          const position = history.findIndex((row) => row.name === name);
          assert.ok(position >= 0 && position < history.length - 1, name);
        }
      } finally {
        await runner.rollbackTransaction();
        await runner.release();
      }
    },
  );
  const root = new TypeOrmEventRemindersRepository(db.manager);
  const service = () =>
    new EventRemindersService(root, new TypeOrmTransactionRunner(db));
  const [{ id: owner }]: { id: number }[] = await db.query(
    "INSERT INTO users (login, name, password_hash, role) VALUES ($1, 'Reminder test', 'synthetic', 'user') RETURNING id",
    [`reminder.${randomUUID()}`],
  );
  const [{ id: sport }]: { id: number }[] = await db.query(
    "SELECT id FROM sports ORDER BY id LIMIT 1",
  );
  await t.test(
    "PG profiles: partial upserts preserve privacy, special preferences and strict false reminder flags",
    async () => {
      const profiles = new TypeOrmProfilesRepository(db.manager);
      const [{ id: specialGroupId }]: { id: number }[] = await db.query(
        "SELECT id FROM special_groups ORDER BY id LIMIT 1",
      );
      await profiles.saveProfile(
        owner,
        {
          isPublic: true,
          preferredSpecialGroupIds: [specialGroupId],
          eventReminder24hEnabled: false,
          eventReminder1hEnabled: false,
        },
        new Date(),
      );
      await profiles.saveProfile(owner, { searchRadiusKm: 10 }, new Date());
      let profile = (await profiles.findProfile(owner))!;
      assert.equal(profile.isPublic, true);
      assert.deepEqual(profile.preferredSpecialGroupIds, [specialGroupId]);
      assert.equal(profile.eventReminder24hEnabled, false);
      assert.equal(profile.eventReminder1hEnabled, false);
      await profiles.saveProfile(owner, { isPublic: false }, new Date());
      await profiles.saveProfile(
        owner,
        { preferredSpecialGroupIds: [] },
        new Date(),
      );
      await profiles.saveProfile(
        owner,
        { eventReminder1hEnabled: true },
        new Date(),
      );
      profile = (await profiles.findProfile(owner))!;
      assert.equal(profile.isPublic, false);
      assert.deepEqual(profile.preferredSpecialGroupIds, []);
      assert.equal(profile.eventReminder24hEnabled, false);
      assert.equal(profile.eventReminder1hEnabled, true);
      assert.equal(profile.searchRadiusKm, 10);
    },
  );
  async function fixture(hours = 2, recipients = 1, online = false) {
    const [{ id }]: { id: number }[] = await db.query(
      `INSERT INTO events (sport_id, organizer_user_id, title, description, location, format, registration_mode, status, starts_at, location_type, latitude, longitude, online_platform, private_info)
      VALUES ($1, $2, 'Reminder test', 'Synthetic fixture', 'Парк', 'open_group', 'free', 'published', statement_timestamp() + $3 * interval '1 hour', $4, $5, $6, 'private-platform', 'private-secret') RETURNING id`,
      [
        sport,
        owner,
        hours,
        online ? "online" : "offline",
        online ? null : 55.75,
        online ? null : 37.61,
      ],
    );
    const users: { id: number }[] = await db.query(
      `INSERT INTO users (login, name, password_hash, role)
      SELECT $1 || '-' || i, 'Reminder recipient', 'synthetic', 'user' FROM generate_series(1, $2::int) i RETURNING id`,
      [randomUUID(), recipients],
    );
    await db.query(
      `INSERT INTO event_participations (event_id, user_id, status, created_at)
      SELECT e.id, u, 'confirmed', e.starts_at - interval '24 hours' FROM events e CROSS JOIN unnest($2::int[]) u WHERE e.id=$1`,
      [id, users.map((u) => u.id)],
    );
    return { id, users: users.map((u) => u.id) };
  }
  async function finish(id: number) {
    await db.query("UPDATE events SET status='unpublished' WHERE id=$1", [id]);
  }
  async function count(id: number) {
    const [{ count }]: { count: number }[] = await db.query(
      "SELECT count(*)::int AS count FROM notifications WHERE payload->>'eventId'=$1 AND dedup_key IS NOT NULL",
      [String(id)],
    );
    return count;
  }
  try {
    await t.test(
      "PG reminders: two workers/restart, bounded recipient batches and public snapshot",
      async () => {
        const f = await fixture(2, 1001, true);
        await Promise.all([service().processDue(), service().processDue()]);
        assert.ok((await count(f.id)) >= 500);
        await service().processDue();
        await service().processDue();
        assert.equal(await count(f.id), 1001);
        await service().processDue();
        assert.equal(await count(f.id), 1001);
        const rows: { body: string; payload: Record<string, unknown> }[] =
          await db.query(
            "SELECT body,payload FROM notifications WHERE payload->>'eventId'=$1 AND dedup_key IS NOT NULL",
            [String(f.id)],
          );
        assert.equal(rows[0].payload.location, "Онлайн");
        assert.match(rows[0].body, /по Москве\. Место: Онлайн$/);
        assert.doesNotMatch(JSON.stringify(rows), /private-/);
        await finish(f.id);
      },
    );

    await t.test(
      "PG reminders: final SQL checks every status and exact join thresholds",
      async () => {
        for (const hours of [24, 1] as const) {
          const f = await fixture(hours === 24 ? 2 : 0.5, 7);
          await db.query(
            `UPDATE event_participations SET status=(ARRAY['confirmed','pending','rejected','cancelled','removed','waitlisted','confirmed'])[array_position($2::int[],user_id)],
          created_at=(SELECT starts_at - $3 * interval '1 hour' FROM events WHERE id=$1)
          WHERE event_id=$1`,
            [f.id, f.users, hours],
          );
          await db.query(
            "UPDATE event_participations SET created_at=created_at + interval '1 microsecond' WHERE event_id=$1 AND user_id=$2",
            [f.id, f.users[6]],
          );
          await service().processDue();
          assert.equal(await count(f.id), 1);
          await finish(f.id);
        }
        for (const status of ["cancelled", "unpublished", "deleted"]) {
          const f = await fixture();
          await db.query("UPDATE events SET status=$2 WHERE id=$1", [
            f.id,
            status,
          ]);
          await service().processDue();
          assert.equal(await count(f.id), 0);
        }
      },
    );

    await t.test(
      "PG reminders: completed first page does not starve later events",
      async () => {
        const ids: number[] = [];
        for (let i = 0; i < 21; i++) ids.push((await fixture()).id);
        assert.equal(await service().processDue(), 20);
        assert.equal(await service().processDue(), 1);
        assert.equal(await service().processDue(), 0);
        for (const id of ids) {
          assert.equal(await count(id), 1);
          await finish(id);
        }
      },
    );

    await t.test(
      "PG reminders: final snapshot respects first opt-out committed on independent connection; re-enable catches up",
      async () => {
        const f = await fixture();
        const a = db.createQueryRunner();
        const b = db.createQueryRunner();
        await a.connect();
        await b.connect();
        try {
          assert.ok((await root.findDueEventIds(20)).includes(f.id));
          await a.startTransaction("READ COMMITTED");
          const repo = new TypeOrmEventRemindersRepository(a.manager);
          const event = (await repo.lockEvent(f.id))!;
          const [{ transaction_isolation: isolation }] = await a.query(
            "SHOW transaction_isolation",
          );
          assert.equal(isolation, "read committed");
          await b.query(
            "INSERT INTO user_profiles (user_id, event_reminder_24h_enabled) VALUES ($1, false)",
            [f.users[0]],
          );
          assert.equal(await repo.insertDue(event, 24, content(event), 500), 0);
          await a.commitTransaction();
          assert.equal(await count(f.id), 0);
          await b.query(
            "UPDATE user_profiles SET event_reminder_24h_enabled=true WHERE user_id=$1",
            [f.users[0]],
          );
          await service().processDue();
          assert.equal(await count(f.id), 1);
        } finally {
          if (a.isTransactionActive) await a.rollbackTransaction();
          await a.release();
          await b.release();
          await finish(f.id);
        }
      },
    );

    await t.test(
      "PG reminders: SKIP LOCKED and committed cancellation/removal/reschedule win",
      async () => {
        for (const mutation of ["cancel", "remove", "reschedule"] as const) {
          const f = await fixture();
          const a = db.createQueryRunner();
          const b = db.createQueryRunner();
          await a.connect();
          await b.connect();
          try {
            await a.startTransaction("READ COMMITTED");
            await a.query("SELECT id FROM events WHERE id=$1 FOR UPDATE", [
              f.id,
            ]);
            await b.startTransaction("READ COMMITTED");
            assert.equal(
              await new TypeOrmEventRemindersRepository(b.manager).lockEvent(
                f.id,
              ),
              null,
            );
            await b.commitTransaction();
            if (mutation === "cancel")
              await a.query(
                "UPDATE events SET status='cancelled' WHERE id=$1",
                [f.id],
              );
            if (mutation === "remove")
              await a.query(
                "UPDATE event_participations SET status='removed' WHERE event_id=$1",
                [f.id],
              );
            if (mutation === "reschedule")
              await new TypeOrmEventsRepository(a.manager).mutate(
                f.id,
                null,
                1,
                (current) => ({
                  ...current,
                  startsAt: new Date(
                    current.startsAt.getTime() + 48 * 3_600_000,
                  ),
                }),
              );
            await a.commitTransaction();
            await service().processDue();
            assert.equal(await count(f.id), 0, mutation);
          } finally {
            if (a.isTransactionActive) await a.rollbackTransaction();
            if (b.isTransactionActive) await b.rollbackTransaction();
            await a.release();
            await b.release();
            await finish(f.id);
          }
        }
      },
    );

    await t.test(
      "PG reminders: delivery committed first serializes a waiting cancellation",
      async () => {
        const f = await fixture();
        const a = db.createQueryRunner();
        const b = db.createQueryRunner();
        await a.connect();
        await b.connect();
        let cancellation: Promise<unknown> | undefined;
        try {
          await a.startTransaction("READ COMMITTED");
          const repo = new TypeOrmEventRemindersRepository(a.manager);
          const event = (await repo.lockEvent(f.id))!;
          assert.equal(await repo.insertDue(event, 24, content(event), 500), 1);
          const [{ pid: aPid }] = await a.query(
            "SELECT pg_backend_pid() AS pid",
          );
          const [{ pid: bPid }] = await b.query(
            "SELECT pg_backend_pid() AS pid",
          );
          cancellation = b.query(
            "UPDATE events SET status='cancelled' WHERE id=$1",
            [f.id],
          );
          let blocked = false;
          for (let i = 0; i < 1000 && !blocked; i++) {
            const [{ blockers }] = await a.query(
              "SELECT pg_blocking_pids($1) AS blockers",
              [bPid],
            );
            blocked = blockers.includes(aPid);
          }
          assert.equal(
            blocked,
            true,
            "cancellation must wait for the event row lock",
          );
          await a.commitTransaction();
          await cancellation;
          assert.equal(await count(f.id), 1);
          await service().processDue();
          assert.equal(await count(f.id), 1);
        } finally {
          if (a.isTransactionActive) await a.rollbackTransaction();
          await cancellation;
          await a.release();
          await b.release();
          await finish(f.id);
        }
      },
    );

    await t.test(
      "PG reminders: rollback releases delivery identity, fresh statement time suppresses expired window",
      async () => {
        const f = await fixture(0.5);
        await assert.rejects(
          db.transaction("READ COMMITTED", async (manager) => {
            const repo = new TypeOrmEventRemindersRepository(manager);
            const event = (await repo.lockEvent(f.id))!;
            assert.equal(
              await repo.insertDue(event, 1, content(event, 1), 500),
              1,
            );
            throw new Error("crash before commit");
          }),
          /crash before commit/,
        );
        assert.equal(await count(f.id), 0);
        await service().processDue();
        assert.equal(await count(f.id), 1);
        await finish(f.id);
        const expired = await fixture(0.5);
        await db.transaction("READ COMMITTED", async (manager) => {
          await manager.query("SELECT transaction_timestamp()");
          await manager.query(
            "UPDATE events SET starts_at=statement_timestamp() - interval '1 microsecond' WHERE id=$1",
            [expired.id],
          );
          const repo = new TypeOrmEventRemindersRepository(manager);
          const event = (await repo.lockEvent(expired.id))!;
          assert.equal(
            await repo.insertDue(event, 1, content(event, 1), 500),
            0,
          );
        });
        assert.equal(await count(expired.id), 0);
        await finish(expired.id);
      },
    );

    await t.test(
      "PG reminders: shared whitelist persists A→B→A, title-only preserves generation",
      async () => {
        const f = await fixture();
        const repo = new TypeOrmEventsRepository(db.manager);
        const original = (await repo.findById(f.id))!;
        await db.query(
          "UPDATE event_participations SET created_at=created_at - interval '24 hours' WHERE event_id=$1",
          [f.id],
        );
        const beforeTitle = await db.query(
          "SELECT starts_at::text FROM events WHERE id=$1",
          [f.id],
        );
        const title = await repo.mutate(f.id, null, 1, (e) => ({
          ...e,
          title: "Другой заголовок",
        }));
        assert.equal(title.reminderScheduleVersion, 1);
        assert.deepEqual(
          await db.query("SELECT starts_at::text FROM events WHERE id=$1", [
            f.id,
          ]),
          beforeTitle,
        );
        await service().processDue();
        const second = await repo.mutate(f.id, null, 2, (e) => ({
          ...e,
          startsAt: new Date(e.startsAt.getTime() + 1000),
        }));
        assert.equal(second.reminderScheduleVersion, 2);
        await service().processDue();
        const third = await repo.mutate(f.id, null, 3, (e) => ({
          ...e,
          startsAt: original.startsAt,
        }));
        assert.equal(third.reminderScheduleVersion, 3);
        await service().processDue();
        assert.equal(await count(f.id), 3);
        await finish(f.id);
      },
    );

    await t.test(
      "PG reminders: full unique dedup conflict target and rollback refusal preserve data",
      async () => {
        const f = await fixture();
        await db.transaction("READ COMMITTED", async (manager) => {
          const repo = new TypeOrmEventRemindersRepository(manager);
          const event = (await repo.lockEvent(f.id))!;
          assert.equal(await repo.insertDue(event, 24, content(event), 500), 1);
          assert.equal(await repo.insertDue(event, 24, content(event), 500), 0);
          const rows = await manager.query(
            `INSERT INTO notifications (user_id,type,title,body,dedup_key)
          SELECT user_id,type,title,body,dedup_key FROM notifications WHERE payload->>'eventId'=$1 AND dedup_key IS NOT NULL
          ON CONFLICT (dedup_key) DO NOTHING RETURNING id`,
            [String(f.id)],
          );
          assert.deepEqual(rows, []);
        });
        const runner = db.createQueryRunner();
        try {
          await assert.rejects(
            new EventReminderFoundation1792482014610().down(runner),
            /напоминания|reminder/i,
          );
        } finally {
          await runner.release();
        }
        assert.equal(await count(f.id), 1);
        await finish(f.id);
      },
    );

    await t.test(
      "PG reminders: representative discovery/final-insert EXPLAIN with existing indexes",
      async () => {
        const f = await fixture(2, 501);
        await db.query(
          `INSERT INTO events (sport_id,organizer_user_id,title,description,location,format,registration_mode,status,starts_at,location_type,latitude,longitude)
        SELECT $1,$2,'Explain synthetic','Fixture','Парк','open_group','free','published', statement_timestamp() + (48 + i) * interval '1 hour','offline',55.75,37.61 FROM generate_series(1,10000) i`,
          [sport, owner],
        );
        await db.query(
          `INSERT INTO event_participations (event_id,user_id,status,created_at)
        SELECT id,$1,'cancelled',statement_timestamp() FROM events WHERE organizer_user_id=$1`,
          [owner],
        );
        await db.query(
          `INSERT INTO notifications (user_id,type,title,body,dedup_key)
        SELECT $1,'event_changed','Synthetic history','Fixture',$2 || ':' || i FROM generate_series(1,50000) i`,
          [owner, `history:${randomUUID()}`],
        );
        await db.query("ANALYZE events");
        await db.query("ANALYZE event_participations");
        await db.query("ANALYZE notifications");
        await db.query("ANALYZE user_profiles");
        const manager = new EntityManager(db);
        let sql = "";
        let params: unknown[] = [];
        const capture = mock.method(
          manager,
          "query",
          async (query: string, parameters: unknown[]) => {
            sql = query;
            params = parameters;
            return [];
          },
        );
        const repo = new TypeOrmEventRemindersRepository(manager);
        await repo.findDueEventIds(20);
        capture.mock.restore();
        const discovery = await db.query(
          `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${sql}`,
          params,
        );
        t.diagnostic(`discovery EXPLAIN ${JSON.stringify(discovery)}`);
        assert.match(
          JSON.stringify(discovery),
          /events_published_starts_at_id_idx/,
        );
        const event = (await root.lockEvent(f.id))!;
        const captureInsert = mock.method(
          manager,
          "query",
          async (query: string, parameters: unknown[]) => {
            sql = query;
            params = parameters;
            return [];
          },
        );
        await repo.insertDue(event, 24, content(event), 500);
        captureInsert.mock.restore();
        await db.transaction("READ COMMITTED", async (tx) => {
          const plan = await tx.query(
            `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${sql}`,
            params,
          );
          t.diagnostic(`final INSERT EXPLAIN ${JSON.stringify(plan)}`);
          assert.match(JSON.stringify(plan), /notifications_dedup_key_unique/);
          assert.equal(plan[0]["QUERY PLAN"][0].Plan["Tuples Inserted"], 500);
        });
        await db.query(
          "UPDATE events SET status='unpublished' WHERE organizer_user_id=$1",
          [owner],
        );
      },
    );
  } finally {
    await db.query(
      "UPDATE events SET status='unpublished' WHERE organizer_user_id=$1",
      [owner],
    );
  }
}
