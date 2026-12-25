import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RegistrationMode } from "../events/activity-format";
import { UserRole } from "../users/user-role.enum";
import {
  canJoin,
  canRejoin,
  canApprove,
  canReject,
  canRemove,
  canCancel,
  JoinContext,
  DecisionContext,
  ParticipationRuleResult,
} from "./participation-rules";
import { ParticipationStatus as S } from "./participation-status.enum";

function context(): JoinContext {
  return {
    event: {
      organizerUserId: 1,
      status: "published",
      registrationMode: RegistrationMode.Free,
      startsAt: new Date("2026-10-20T12:00:00Z"),
      endsAt: new Date("2026-10-20T14:00:00Z"),
      allowLateJoin: false,
      maxParticipants: 2,
      waitlistEnabled: false,
    },
    user: { id: 2, role: UserRole.User },
    existing: null,
    banned: false,
    confirmedCount: 1,
    now: new Date("2026-10-20T11:00:00Z"),
  };
}
function denied(
  result: ParticipationRuleResult,
  code: number,
  message?: string,
) {
  assert.equal(result.ok, false);
  if (result.ok) assert.fail("Ожидался отказ");
  assert.equal(result.code, code);
  if (message) assert.equal(result.message, message);
}
function allowed(result: ParticipationRuleResult, nextStatus: S) {
  assert.deepEqual(result, { ok: true, nextStatus });
}
function decision(status = S.Pending) {
  const ctx = context();
  return {
    ...ctx,
    user: { id: 1, role: UserRole.Organization },
    existing: { userId: 2, status },
  };
}

describe("participation rules", () => {
  it("free confirms; application stays pending even when full", () => {
    const ctx = context();
    const snapshot = structuredClone(ctx);
    allowed(canJoin(ctx), S.Confirmed);
    assert.deepEqual(ctx, snapshot);
    ctx.event!.registrationMode = RegistrationMode.Application;
    ctx.confirmedCount = 2;
    allowed(canJoin(ctx), S.Pending);
  });

  for (const role of [UserRole.Admin, UserRole.Organization]) {
    it(`rejects role ${role}`, () => {
      const ctx = context();
      ctx.user.role = role;
      denied(canJoin(ctx), 403);
    });
  }
  it("rejects the author and a banned participant", () => {
    const ctx = context();
    ctx.user.id = 1;
    denied(canJoin(ctx), 403);
    ctx.user.id = 2;
    ctx.banned = true;
    denied(
      canJoin(ctx),
      403,
      "Организатор ограничил вашу запись на это мероприятие",
    );
  });
  for (const status of ["draft", "unpublished", "deleted"]) {
    it(`hides ${status}`, () => {
      const ctx = context();
      ctx.event!.status = status;
      denied(canJoin(ctx), 404);
    });
  }
  it("rejects a missing or cancelled event", () => {
    const ctx = context();
    ctx.event!.status = "cancelled";
    denied(canJoin(ctx), 409, "Запись закрыта");
    ctx.event = null;
    denied(canJoin(ctx), 404);
  });

  for (const status of [S.Pending, S.Confirmed, S.Waitlisted]) {
    it(`rejects duplicate ${status}`, () => {
      const ctx = context();
      ctx.existing = { userId: 2, status };
      denied(canJoin(ctx), 409, "Вы уже записаны");
      denied(canRejoin(ctx), 409);
    });
  }
  for (const status of [S.Cancelled, S.Rejected, S.Removed]) {
    it(`rejoins after ${status} but still checks ban, capacity and time`, () => {
      const ctx = context();
      ctx.existing = { userId: 2, status };
      allowed(canRejoin(ctx), S.Confirmed);
      ctx.banned = true;
      denied(canRejoin(ctx), 403);
      ctx.banned = false;
      ctx.confirmedCount = 2;
      denied(canRejoin(ctx), 409);
      ctx.confirmedCount = 0;
      ctx.now = ctx.event!.startsAt;
      denied(canRejoin(ctx), 409);
    });
  }
  it("rejoin requires an old record", () => denied(canRejoin(context()), 409));

  it("closes at start; late join closes exactly at end", () => {
    const ctx = context();
    ctx.now = ctx.event!.startsAt;
    denied(canJoin(ctx), 409, "Запись закрыта");
    ctx.event!.allowLateJoin = true;
    allowed(canJoin(ctx), S.Confirmed);
    ctx.now = new Date("2026-10-20T13:59:59.999Z");
    allowed(canJoin(ctx), S.Confirmed);
    ctx.now = ctx.event!.endsAt!;
    denied(canJoin(ctx), 409, "Запись закрыта");
  });
  it("uses duration when end is missing, otherwise fails closed at start", () => {
    const ctx = context();
    ctx.event!.allowLateJoin = true;
    ctx.event!.endsAt = null;
    ctx.event!.durationMinutes = 60;
    ctx.now = new Date("2026-10-20T12:30:00Z");
    allowed(canJoin(ctx), S.Confirmed);
    ctx.now = new Date("2026-10-20T13:00:00Z");
    denied(canJoin(ctx), 409);
    ctx.event!.durationMinutes = null;
    ctx.now = ctx.event!.startsAt;
    denied(canJoin(ctx), 409);
  });
  it("rejects invalid clock values", () => {
    const ctx = context();
    ctx.now = new Date(NaN);
    denied(canJoin(ctx), 409);
  });

  it("checks event, team and role capacity independently", () => {
    for (const limits of [
      { confirmedCount: 2 },
      { teamCapacity: 1, teamCount: 1 },
      { slotCapacity: 1, slotCount: 1 },
      { slotCapacity: 0, slotCount: 0 },
    ]) {
      const ctx = { ...context(), ...limits };
      denied(canJoin(ctx), 409, "Мест нет");
      ctx.event!.waitlistEnabled = true;
      allowed(canJoin(ctx), S.Waitlisted);
    }
    const ctx = context();
    ctx.event!.maxParticipants = null;
    ctx.confirmedCount = 100000;
    allowed(canJoin(ctx), S.Confirmed);
    allowed(
      canJoin({
        ...ctx,
        teamCapacity: 2,
        teamCount: 1,
        slotCapacity: 2,
        slotCount: 1,
      }),
      S.Confirmed,
    );
    denied(canJoin({ ...ctx, teamCapacity: 1 }), 409);
  });

  it("author approves a pending application only if space is still available", () => {
    const ctx = decision();
    allowed(canApprove(ctx), S.Confirmed);
    ctx.confirmedCount = 2;
    denied(canApprove(ctx), 409, "Мест нет");
    ctx.event!.waitlistEnabled = true;
    denied(canApprove(ctx), 409, "Мест нет");
    ctx.confirmedCount = 0;
    ctx.banned = true;
    denied(canApprove(ctx), 403);
    ctx.banned = false;
    ctx.now = ctx.event!.startsAt;
    denied(canApprove(ctx), 409);
    ctx.event!.allowLateJoin = true;
    allowed(canApprove(ctx), S.Confirmed);
    denied(canApprove({ ...ctx, slotCapacity: 1, slotCount: 1 }), 409);
    denied(canApprove({ ...ctx, teamCapacity: 1, teamCount: 1 }), 409);
  });

  const actions: [
    string,
    (ctx: DecisionContext) => ParticipationRuleResult,
    S,
    S,
  ][] = [
    ["reject", canReject, S.Pending, S.Rejected],
    ["remove", canRemove, S.Confirmed, S.Removed],
  ];
  for (const [name, action, from, to] of actions) {
    it(`${name}: author and source state are required`, () => {
      const ctx = decision(from);
      allowed(action(ctx), to);
      ctx.user.id = 3;
      denied(action(ctx), 403);
      ctx.user.id = 1;
      for (const status of Object.values(S).filter((s) =>
        name === "remove"
          ? ![S.Pending, S.Confirmed, S.Waitlisted].includes(s)
          : s !== from,
      )) {
        ctx.existing.status = status;
        denied(action(ctx), 409);
      }
      ctx.existing.status = from;
      ctx.event!.status = "unpublished";
      denied(action(ctx), 404);
      ctx.event!.status = "cancelled";
      denied(action(ctx), 409);
      denied(action({ ...ctx, event: null }), 404);
      ctx.event!.status = "published";
      denied(action({ ...ctx, existing: null }), 404);
    });
  }
  for (const status of [S.Pending, S.Confirmed, S.Waitlisted]) {
    it(`removes active status ${status}`, () => {
      allowed(canRemove(decision(status)), S.Removed);
    });
  }
  it("approve checks ownership, existence and pending status", () => {
    const ctx = decision();
    denied(canApprove({ ...ctx, user: { id: 3, role: UserRole.User } }), 403);
    denied(canApprove({ ...ctx, existing: null }), 404);
    for (const status of Object.values(S).filter((s) => s !== S.Pending))
      denied(canApprove({ ...ctx, existing: { userId: 2, status } }), 409);
  });
  for (const status of Object.values(S)) {
    it(`cancel ${status}: only own active records before start`, () => {
      const ctx = { ...context(), existing: { userId: 2, status } };
      if ([S.Pending, S.Confirmed, S.Waitlisted].includes(status))
        allowed(canCancel(ctx), S.Cancelled);
      else denied(canCancel(ctx), 409);
      denied(canCancel({ ...ctx, user: { id: 3, role: UserRole.User } }), 403);
      ctx.now = ctx.event!.startsAt;
      ctx.event!.allowLateJoin = true;
      denied(canCancel(ctx), 409);
    });
  }
  it("cancel requires an existing participation", () =>
    denied(canCancel(context()), 404));
});
