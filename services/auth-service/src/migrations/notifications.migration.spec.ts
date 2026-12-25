import { PostsSubscriptions1762001300000 } from "./1762001300000-PostsSubscriptions";
import assert from "node:assert/strict";
import { it } from "node:test";
import { QueryRunner } from "typeorm";
import { NotificationType } from "../notifications/notification.entity";
import { Notifications1762000600000 } from "./1762000600000-Notifications";
import { UserPublicProfiles1792482014620 } from "./1792482014620-UserPublicProfiles";
import { EventReminderFoundation1792482014610 } from "./1792482014610-EventReminderFoundation";
import { MIGRATIONS } from "./index";

const ORIGINAL_NOTIFICATION_TYPES = [
  "application_received",
  "participation_confirmed",
  "participation_rejected",
  "participation_removed",
  "event_changed",
  "event_cancelled",
  "event_moderated",
  "comment_reply",
  "invitation_received",
  "waitlist_promoted",
  "event_edited_by_moderator",
];

function notificationTypes(sql: string): string[] {
  const check = sql.match(/CHECK \(type IN \(([\s\S]*?)\)\)/);
  assert.ok(check, "Ограничение типов уведомлений отсутствует");
  return Array.from(check[1].matchAll(/'([^']+)'/g), ([, type]) => type).sort();
}

it("исходная миграция уведомлений зарегистрирована, идемпотентна и сохраняет исторические типы и индексы", async () => {
  assert.ok(MIGRATIONS.includes(Notifications1762000600000));
  const queries: string[] = [];
  const runner = {
    query: async (sql: string) => {
      queries.push(sql);
      return [];
    },
  } as unknown as QueryRunner;
  await new Notifications1762000600000().up(runner);
  assert.equal(queries.length, 3);
  for (const sql of queries) {
    assert.match(sql.trim(), /^CREATE (TABLE|INDEX) IF NOT EXISTS /);
    assert.doesNotMatch(
      sql,
      /\b(DROP|TRUNCATE|DELETE FROM|UPDATE \w+ SET|ALTER TABLE)\b/,
    );
  }
  assert.deepEqual(
    notificationTypes(queries[0]),
    [...ORIGINAL_NOTIFICATION_TYPES].sort(),
  );
  assert.match(queries[0], /REFERENCES users\(id\) ON DELETE CASCADE/);
  assert.match(queries[0], /payload JSONB/);
  assert.match(queries[1], /user_id, created_at DESC, id DESC/);
  assert.match(queries[2], /user_id\) WHERE read_at IS NULL/);
});

it("миграция публичных профилей расширяет ограничение до полного enum без удаления истории", async () => {
  const originalIndex = MIGRATIONS.indexOf(Notifications1762000600000);
  const profileIndex = MIGRATIONS.indexOf(UserPublicProfiles1792482014620);
  assert.ok(originalIndex >= 0 && profileIndex > originalIndex);
  const subscriptionsIndex = MIGRATIONS.indexOf(
    PostsSubscriptions1762001300000,
  );
  assert.ok(subscriptionsIndex >= 0 && profileIndex > subscriptionsIndex);
  const remindersIndex = MIGRATIONS.indexOf(
    EventReminderFoundation1792482014610,
  );
  assert.ok(remindersIndex >= 0 && profileIndex > remindersIndex);
  const migrationTimestamps = MIGRATIONS.map((migration) =>
    Number(/(\d{13})$/.exec(migration.name)?.[1]),
  );
  assert.equal(new Set(migrationTimestamps).size, MIGRATIONS.length);
  assert.ok(migrationTimestamps.includes(1792482014620));
  assert.equal(
    MIGRATIONS.filter(
      (migration) => migration === UserPublicProfiles1792482014620,
    ).length,
    1,
  );
  const queries: string[] = [];
  const runner = {
    query: async (sql: string) => {
      queries.push(sql.replace(/\s+/g, " ").trim());
      return [];
    },
  } as unknown as QueryRunner;
  await new PostsSubscriptions1762001300000().up(runner);
  const socialCheck = queries.find((sql) =>
    sql.includes("ADD CONSTRAINT notifications_type_check"),
  );
  assert.ok(socialCheck);
  assert.deepEqual(
    notificationTypes(socialCheck),
    [...ORIGINAL_NOTIFICATION_TYPES, "post_published", "post_hidden"].sort(),
  );
  queries.length = 0;
  await new EventReminderFoundation1792482014610().up(runner);
  const remindersCheck = queries.find((sql) =>
    sql.includes("ADD CONSTRAINT notifications_type_check"),
  );
  assert.ok(remindersCheck);
  assert.deepEqual(
    notificationTypes(remindersCheck),
    [
      ...ORIGINAL_NOTIFICATION_TYPES,
      "post_published",
      "post_hidden",
      "event_reminder_24h",
      "event_reminder_1h",
    ].sort(),
  );
  queries.length = 0;
  const migration = new UserPublicProfiles1792482014620();
  await migration.up(runner);
  assert.equal(
    queries[0],
    "ALTER TABLE notifications DROP CONSTRAINT notifications_type_check",
  );
  assert.match(
    queries[1],
    /^ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK/,
  );
  assert.deepEqual(
    notificationTypes(queries[1]),
    Object.values(NotificationType).sort(),
  );
  assert.doesNotMatch(queries[1], /NOT VALID/);
  for (const sql of queries) {
    assert.doesNotMatch(
      sql,
      /\b(DROP TABLE|TRUNCATE|DELETE FROM|UPDATE \w+ SET)\b/,
    );
  }

  queries.length = 0;
  await migration.down(runner);
  assert.equal(
    queries[1],
    "ALTER TABLE notifications DROP CONSTRAINT notifications_type_check",
  );
  assert.match(
    queries[2],
    /^ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK/,
  );
  assert.deepEqual(
    notificationTypes(queries[2]),
    [
      ...ORIGINAL_NOTIFICATION_TYPES,
      "post_published",
      "post_hidden",
      "event_reminder_24h",
      "event_reminder_1h",
    ].sort(),
  );
  assert.match(queries[2], /NOT VALID$/);
  for (const sql of queries) {
    assert.doesNotMatch(
      sql,
      /\b(DROP TABLE notifications|TRUNCATE|DELETE FROM|UPDATE \w+ SET)\b/,
    );
  }
});
