import assert from "node:assert/strict";
import { it } from "node:test";
import { QueryRunner } from "typeorm";
import { NotificationType } from "../notifications/notification.entity";
import { EventReminderFoundation1792482014610 } from "./1792482014610-EventReminderFoundation";
import { UserPublicProfiles1792482014620 } from "./1792482014620-UserPublicProfiles";
import { MIGRATIONS } from "./index";

function runner(active = false, refuse = false) {
  const queries: string[] = [];
  const calls: string[] = [];
  const queryRunner = {
    isTransactionActive: active,
    startTransaction: async () => {
      calls.push("begin");
    },
    commitTransaction: async () => {
      calls.push("commit");
    },
    rollbackTransaction: async () => {
      calls.push("rollback");
    },
    query: async (sql: string) => {
      queries.push(sql);
      if (refuse && sql.includes("DO $$"))
        throw new Error("Cannot revert event reminders without data loss");
      return [];
    },
  } as unknown as QueryRunner;
  return { queryRunner, queries, calls };
}

it("подготовленная миграция зарегистрирована и добавляет defaults, полный UNIQUE и CHECK", async () => {
  const reminderIndex = MIGRATIONS.indexOf(
    EventReminderFoundation1792482014610,
  );
  assert.ok(reminderIndex >= 0);
  assert.ok(
    reminderIndex < MIGRATIONS.indexOf(UserPublicProfiles1792482014620),
  );
  const timestamps = MIGRATIONS.map((migration) =>
    Number(migration.name.slice(-13)),
  );
  assert.equal(new Set(timestamps).size, timestamps.length);
  assert.deepEqual(
    timestamps,
    [...timestamps].sort((a, b) => a - b),
  );
  const { queryRunner, queries } = runner();
  await new EventReminderFoundation1792482014610().up(queryRunner);
  const sql = queries.join("\n");
  assert.match(sql, /event_reminder_24h_enabled BOOLEAN NOT NULL DEFAULT TRUE/);
  assert.match(sql, /event_reminder_1h_enabled BOOLEAN NOT NULL DEFAULT TRUE/);
  assert.match(sql, /reminder_schedule_version INTEGER NOT NULL DEFAULT 1/);
  assert.match(sql, /ADD COLUMN dedup_key TEXT,/);
  assert.match(sql, /UNIQUE \(dedup_key\),/);
  assert.doesNotMatch(sql, /UNIQUE.*WHERE|DELETE|TRUNCATE|UPDATE /);
  for (const type of Object.values(NotificationType).filter(
    (type) =>
      type !== NotificationType.PublicProfileApproved &&
      type !== NotificationType.PublicProfileHidden,
  ))
    assert.ok(sql.includes(`'${type}'`), type);
});

it("down проверяет потерю данных под блокировкой и в транзакции до удаления колонок", async () => {
  const { queryRunner, queries, calls } = runner();
  await new EventReminderFoundation1792482014610().down(queryRunner);
  assert.deepEqual(calls, ["begin", "commit"]);
  assert.match(
    queries[0],
    /LOCK TABLE user_profiles, events, notifications IN ACCESS EXCLUSIVE MODE/,
  );
  assert.match(queries[1], /dedup_key IS NOT NULL/);
  assert.match(queries[1], /event_reminder_24h.*event_reminder_1h/);
  assert.match(queries[1], /reminder_schedule_version <> 1/);
  assert.match(
    queries[1],
    /NOT event_reminder_24h_enabled OR NOT event_reminder_1h_enabled/,
  );
  assert.match(queries[1], /RAISE EXCEPTION/);
  assert.doesNotMatch(queries.join("\n"), /DELETE|TRUNCATE/);
  assert.match(queries[2], /DROP COLUMN dedup_key/);
  for (const type of Object.values(NotificationType)) {
    assert.equal(
      queries[2].includes(`'${type}'`),
      type !== NotificationType.EventReminder24h &&
        type !== NotificationType.EventReminder1h &&
        type !== NotificationType.PublicProfileApproved &&
        type !== NotificationType.PublicProfileHidden,
      type,
    );
  }
});

it("down при отказе откатывается без удаления данных; внешней транзакцией управляет вызывающий", async () => {
  for (const active of [false, true]) {
    const { queryRunner, queries, calls } = runner(active, true);
    await assert.rejects(
      new EventReminderFoundation1792482014610().down(queryRunner),
      /without data loss/,
    );
    assert.deepEqual(calls, active ? [] : ["begin", "rollback"]);
    assert.equal(queries.length, 2);
    assert.doesNotMatch(queries.join("\n"), /DROP COLUMN/);
  }
});
