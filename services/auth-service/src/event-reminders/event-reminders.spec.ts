import assert from "node:assert/strict";
import { test, mock } from "node:test";
import { Logger } from "@nestjs/common";
import { AuthenticatedUser } from "../auth/authenticated-user";
import {
  ActivityFormat,
  EventStatus,
  RegistrationMode,
} from "../events/activity-format";
import { LocationType } from "../events/events.types";
import { CreateEventDto } from "../events/dto/event-input.dto";
import { InvitesService } from "../invites/invites.service";
import { NotificationType } from "../notifications/notification.entity";
import { NotificationsService } from "../notifications/notifications.service";
import { EventParticipation } from "../participations/event-participation.entity";
import { ParticipationStatus } from "../participations/participation-status.enum";
import { ParticipationsService } from "../participations/participations.service";
import { createTestContext } from "../testing/fixtures";
import { RecordingPushPort } from "../testing/recording-push-port";
import { UserRole } from "../users/user-role.enum";
import { EventRemindersService } from "./event-reminders.service";
import { EventRemindersWorker } from "./event-reminders.worker";

async function fixture(
  remainingHours = 24,
  overrides: Partial<CreateEventDto> = {},
) {
  const ctx = createTestContext();
  const p = ctx.persistence;
  async function actor(login: string): Promise<AuthenticatedUser> {
    const user = await p.users.create({
      login,
      name: login,
      passwordHash: "test",
      role: UserRole.User,
    });
    return { id: user.id, role: user.role, sessionId: "test" };
  }
  const owner = await actor("owner");
  const user = await actor("user");
  const event = await ctx.events.create(
    {
      sportId: 1,
      title: "Бег",
      description: "Встреча",
      location: "Парк",
      latitude: 55.75,
      longitude: 37.61,
      startsAt: new Date(
        ctx.clock.now().getTime() + remainingHours * 3_600_000,
      ).toISOString(),
      ...overrides,
    },
    owner,
  );
  const service = new EventRemindersService(p.eventReminders, p.transactions);
  function participation(
    hoursBeforeStart = 24,
    status = ParticipationStatus.Confirmed,
    userId = user.id,
  ) {
    const row = Object.assign(new EventParticipation(), {
      id: ++p.store.state.participationSequence,
      eventId: event.id,
      userId,
      status,
      createdAt: new Date(
        new Date(event.startsAt).getTime() - hoursBeforeStart * 3_600_000,
      ),
      updatedAt: ctx.clock.now(),
      teamId: null,
      roleSlotId: null,
      message: null,
      answer: null,
      decisionReason: null,
      decidedByUserId: null,
      decidedAt: null,
      inviteId: null,
      firstTime: false,
      meetRequest: false,
    });
    p.store.state.participations.push(row);
    return row;
  }
  const notifications = new NotificationsService(
    p.notifications,
    ctx.clock,
    new RecordingPushPort(),
  );
  const registrations = new ParticipationsService(
    p.transactions,
    p.participations,
    p.events,
    p.users,
    ctx.clock,
    notifications,
    p.feedback,
  );
  return {
    ...ctx,
    p,
    owner,
    user,
    event,
    service,
    participation,
    registrations,
    actor,
    notifications,
  };
}

test("reminders: exact windows and join equality, no late-join catchup", async () => {
  for (const [remaining, joined, expected] of [
    [24, 24, 1],
    [24.0001, 48, 0],
    [23, 23, 0],
    [23, 24, 1],
    [1.0001, 24, 1],
    [1, 24, 1],
    [1, 1, 1],
    [1, 0.9999, 0],
    [0.5, 1, 1],
    [0.5, 0.5, 0],
  ]) {
    const f = await fixture(remaining);
    f.participation(joined);
    assert.equal(
      await f.service.processDue(),
      expected,
      `${remaining}/${joined}`,
    );
    if (expected)
      assert.equal(
        f.p.store.state.notifications[0].type,
        remaining > 1
          ? NotificationType.EventReminder24h
          : NotificationType.EventReminder1h,
      );
  }
  const f = await fixture(1);
  f.participation();
  f.clock.advanceSeconds(3600);
  assert.equal(await f.service.processDue(), 0);
});

test("reminders: only confirmed and published; private fields never enter text/payload", async () => {
  for (const status of Object.values(ParticipationStatus)) {
    const f = await fixture();
    f.participation(24, status);
    assert.equal(
      await f.service.processDue(),
      status === ParticipationStatus.Confirmed ? 1 : 0,
    );
  }
  for (const status of Object.values(EventStatus)) {
    const f = await fixture();
    f.participation();
    f.p.store.state.events[0].status = status;
    assert.equal(
      await f.service.processDue(),
      status === EventStatus.Published ? 1 : 0,
    );
  }
  const f = await fixture(24, {
    locationType: LocationType.Online,
    onlinePlatform: "secret-platform",
    privateInfo: "secret-private",
    latitude: null,
    longitude: null,
  });
  f.participation();
  await f.service.processDue();
  const row = f.p.store.state.notifications[0];
  assert.equal(row.link, `/events/${f.event.id}`);
  assert.deepEqual(row.payload, {
    eventId: f.event.id,
    startsAt: f.event.startsAt,
    location: "Онлайн",
    reminderHours: 24,
  });
  assert.match(row.body, /начнётся завтра\. Место: Онлайн$/);
  assert.doesNotMatch(row.body, /\d{1,2}:\d{2}|по Москве/);
  assert.doesNotMatch(JSON.stringify(row), /secret-/);
});

test("reminders: independent opt-outs, missing profile defaults, re-enable and restart dedup", async () => {
  const f = await fixture();
  const participation = f.participation();
  await f.p.profiles.saveProfile(
    f.user.id,
    { eventReminder24hEnabled: false },
    f.clock.now(),
  );
  assert.equal(await f.service.processDue(), 0);
  await f.p.profiles.saveProfile(
    f.user.id,
    { eventReminder24hEnabled: true, eventReminder1hEnabled: false },
    f.clock.now(),
  );
  assert.equal(await f.service.processDue(), 1);
  await f.p.notifications.markRead(
    f.user.id,
    [f.p.store.state.notifications[0].id],
    f.clock.now(),
  );
  const restarted = new EventRemindersService(
    f.p.eventReminders,
    f.p.transactions,
  );
  assert.equal(await restarted.processDue(), 0);
  participation.createdAt = new Date(participation.createdAt.getTime() + 1000);
  assert.equal(await restarted.processDue(), 0);
  f.clock.advanceSeconds(23 * 3600);
  assert.equal(await restarted.processDue(), 0);
  await f.p.profiles.saveProfile(
    f.user.id,
    { eventReminder1hEnabled: true },
    f.clock.now(),
  );
  assert.equal(await restarted.processDue(), 1);
  assert.equal(await restarted.processDue(), 0);
});

test("reminders: final opt-out/cancel/remove wins and failed delivery rolls back", async () => {
  for (const change of ["preference", "cancel", "remove"] as const) {
    const f = await fixture();
    const row = f.participation();
    const discover = f.p.eventReminders.findDueEventIds.bind(
      f.p.eventReminders,
    );
    f.p.eventReminders.findDueEventIds = async (limit) => {
      const ids = await discover(limit);
      if (change === "preference")
        await f.p.profiles.saveProfile(
          f.user.id,
          { eventReminder24hEnabled: false },
          f.clock.now(),
        );
      if (change === "cancel")
        f.p.store.state.events[0].status = EventStatus.Cancelled;
      if (change === "remove") row.status = ParticipationStatus.Removed;
      return ids;
    };
    assert.equal(await f.service.processDue(), 0);
  }
  const f = await fixture();
  f.participation();
  const insert = f.p.eventReminders.insertDue.bind(f.p.eventReminders);
  f.p.eventReminders.insertDue = async (...args) => {
    await insert(...args);
    throw new Error("crash before commit");
  };
  await assert.rejects(f.service.processDue(), /crash/);
  assert.equal(f.p.store.state.notifications.length, 0);
  f.p.eventReminders.insertDue = insert;
  assert.equal(await f.service.processDue(), 1);
});

test("reminders: persisted A→B→A generations, same instant/title/place does not reset", async () => {
  const f = await fixture(23);
  f.participation(48);
  assert.equal(await f.service.processDue(), 1);
  await f.events.update(f.event.id, f.owner, 1, {
    title: "Новое название",
    location: "Другое место",
    startsAt: f.event.startsAt.replace(".000Z", "+00:00"),
  });
  assert.equal(f.p.store.state.events[0].reminderScheduleVersion, 1);
  assert.equal(await f.service.processDue(), 0);
  await f.events.update(f.event.id, f.owner, 2, {
    startsAt: new Date(
      new Date(f.event.startsAt).getTime() + 1000,
    ).toISOString(),
  });
  assert.equal(f.p.store.state.events[0].reminderScheduleVersion, 2);
  assert.equal(await f.service.processDue(), 1);
  await f.events.update(f.event.id, f.owner, 3, { startsAt: f.event.startsAt });
  assert.equal(f.p.store.state.events[0].reminderScheduleVersion, 3);
  assert.equal(await f.service.processDue(), 1);
});

test("reminders: bounded recipient/event batches complete without first-page starvation", async () => {
  const f = await fixture();
  for (let i = 0; i < 1001; i++)
    f.participation(24, ParticipationStatus.Confirmed, i + 100);
  assert.deepEqual(
    await Promise.all([f.service.processDue(), f.service.processDue()]),
    [500, 500],
  );
  assert.equal(await f.service.processDue(), 1);
  for (let i = 0; i < 22; i++) {
    const event = structuredClone(f.p.store.state.events[0]);
    event.id = ++f.p.store.state.sequences.events;
    f.p.store.state.events.push(event);
    const p = f.participation();
    p.eventId = event.id;
  }
  assert.equal(await f.service.processDue(), 20);
  assert.equal(await f.service.processDue(), 2);
  assert.equal(await f.service.processDue(), 0);
});

test("entry writers: free rejoin/team rejoin/invite rejoin reset createdAt but reuse participation id", async () => {
  for (const path of ["free", "team", "invite"] as const) {
    const f = await fixture(
      48,
      path === "team"
        ? {
            format: ActivityFormat.Team,
            registrationMode: RegistrationMode.Application,
            teamCount: 3,
            teamSize: 3,
          }
        : {},
    );
    const old = f.participation(72, ParticipationStatus.Cancelled);
    if (path === "free") await f.registrations.join(f.event.id, {}, f.user);
    if (path === "team")
      await f.registrations.createTeam(f.event.id, {}, f.user);
    if (path === "invite") {
      const invites = new InvitesService(
        f.p.transactions,
        f.p.invites,
        f.p.events,
        f.p.participations,
        f.clock,
        f.notifications,
      );
      const invite = await invites.create(f.event.id, {}, f.owner);
      await invites.accept(invite.token, {}, f.user);
    }
    const current = await f.p.participations.findById(old.id);
    assert.equal(current?.id, old.id);
    assert.equal(
      current?.createdAt.toISOString(),
      f.clock.now().toISOString(),
      path,
    );
  }
});

test("entry writers: application approval and waitlist promotion keep original entry timestamp", async () => {
  const f = await fixture(24, {
    registrationMode: RegistrationMode.Application,
  });
  const joined = await f.registrations.join(f.event.id, {}, f.user);
  assert.equal(await f.service.processDue(), 0);
  f.clock.advanceSeconds(3600);
  await f.registrations.decide(f.event.id, joined.id, f.owner, true);
  assert.equal(
    (await f.p.participations.findById(joined.id))?.createdAt.toISOString(),
    joined.createdAt,
  );
  assert.equal(await f.service.processDue(), 1);
  const w = await fixture(24, { maxParticipants: 1, waitlistEnabled: true });
  const other = await w.actor("other");
  await w.registrations.join(w.event.id, {}, w.user);
  const waiting = await w.registrations.join(w.event.id, {}, other);
  w.clock.advanceSeconds(3600);
  await w.registrations.cancel(w.event.id, w.user);
  const promoted = await w.p.participations.findById(waiting.id);
  assert.equal(promoted?.status, ParticipationStatus.Confirmed);
  assert.equal(promoted?.createdAt.toISOString(), waiting.createdAt);
  assert.equal(await w.service.processDue(), 1);
});

test("worker: immediate poll, serialization, error retry, shutdown drain and no post-shutdown tick", async () => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let calls = 0;
  const f = await fixture();
  f.service.processDue = async () => {
    calls++;
    await gate;
    throw new Error("retryable");
  };
  const log = mock.method(Logger.prototype, "error", () => undefined);
  try {
    const worker = new EventRemindersWorker(f.service);
    worker.onApplicationBootstrap();
    const active = worker.tick();
    assert.equal(calls, 1);
    let drained = false;
    const drain = worker.beforeApplicationShutdown().then(() => {
      drained = true;
    });
    await Promise.resolve();
    assert.equal(drained, false);
    release();
    await Promise.all([active, drain]);
    assert.equal(log.mock.callCount(), 1);
    await worker.tick();
    assert.equal(calls, 1);
    f.service.processDue = async () => {
      calls++;
      if (calls === 2) throw new Error("retry");
      return 0;
    };
    const restarted = new EventRemindersWorker(f.service);
    await restarted.tick();
    await restarted.tick();
    assert.equal(calls, 3);
    await restarted.beforeApplicationShutdown();
  } finally {
    log.mock.restore();
  }
});

test("worker: native timer retries at 30 seconds and is cleared on shutdown", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const f = await fixture();
  let calls = 0;
  f.service.processDue = async () => {
    calls++;
    return 0;
  };
  const worker = new EventRemindersWorker(f.service);
  await worker.tick();
  t.mock.timers.tick(29_999);
  assert.equal(calls, 1);
  t.mock.timers.tick(1);
  assert.equal(calls, 2);
  await worker.tick();
  await worker.beforeApplicationShutdown();
  t.mock.timers.tick(30_000);
  assert.equal(calls, 2);
});
