import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ActivityEvent } from "../events/activity-event.entity";
import { OrganizationStatus } from "../organizations/organization-status.enum";
import { toRecEvent } from "./rec-event.mapper";

function entity(overrides: Partial<ActivityEvent> = {}): ActivityEvent {
  return {
    id: 5,
    status: "published",
    sport: { id: 1, name: "Футбол", isAdminDefined: true },
    organizerUserId: 9,
    organization: null,
    locationType: "offline",
    latitude: 55.75,
    longitude: 37.61,
    startsAt: new Date("2026-10-24T07:00:00.000Z"),
    endsAt: null,
    templateSnapshot: null,
    allowLateJoin: false,
    levelMin: null,
    levelMax: null,
    beginnerFriendly: false,
    maxParticipants: null,
    teamCount: null,
    teamSize: null,
    waitlistEnabled: false,
    roles: [],
    roleSlots: [],
    teams: [],
    ...overrides,
  } as unknown as ActivityEvent;
}

describe("toRecEvent: мероприятие → вход подсчёта", () => {
  it("передаёт реальные возрастные ограничения и сохраняет отсутствие границ", () => {
    const restricted = toRecEvent(entity({ minAge: 18, maxAge: 65 }), []);
    assert.equal(restricted.minAge, 18);
    assert.equal(restricted.maxAge, 65);
    const unrestricted = toRecEvent(entity(), []);
    assert.equal(unrestricted.minAge, null);
    assert.equal(unrestricted.maxAge, null);
  });
  it("координаты и допущенная организация — доверие", () => {
    const rec = toRecEvent(
      entity({
        organization: { status: OrganizationStatus.Approved },
      } as unknown as Partial<ActivityEvent>),
      [],
    );
    assert.equal(rec.latitude, 55.75);
    assert.equal(rec.longitude, 37.61);
    assert.equal(rec.organizationVerified, true);
    assert.equal(rec.spotsLeft, null);
    assert.equal(rec.participantsCount, 0);
    assert.equal(
      toRecEvent(
        entity({
          organization: { status: OrganizationStatus.Pending },
        } as unknown as Partial<ActivityEvent>),
        [],
      ).organizationVerified,
      false,
    );
  });

  it("длительность без endsAt — из снимка шаблона", () => {
    const rec = toRecEvent(
      entity({
        templateSnapshot: { template: { durationMinutes: 90 } },
      } as unknown as Partial<ActivityEvent>),
      [],
    );
    assert.equal(rec.durationMinutes, 90);
  });

  it("свободные места, слоты ролей и команды — по подтверждённым", () => {
    const rec = toRecEvent(
      entity({
        teamCount: 2,
        teamSize: 2,
        roles: [{ code: "goalkeeper", name: "Вратарь", defaultCount: 1 }],
        roleSlots: [
          { id: 31, code: "goalkeeper", name: "Вратарь", capacity: 1 },
        ],
        teams: [
          { id: 21, capacity: 2, lookingFor: ["defender"] },
          { id: 22, capacity: null, lookingFor: [] },
        ],
      } as unknown as Partial<ActivityEvent>),
      [
        { teamId: 21, roleSlotId: 31 },
        { teamId: 21, roleSlotId: null },
        { teamId: 22, roleSlotId: null },
      ],
    );
    assert.equal(rec.spotsLeft, 1);
    assert.equal(rec.participantsCount, 3);
    assert.deepEqual(rec.roleSlots, [
      { code: "goalkeeper", name: "Вратарь", capacity: 1, taken: 1 },
    ]);
    assert.deepEqual(rec.teams, [
      { capacity: 2, membersCount: 2, lookingFor: ["defender"] },
      {
        capacity: Number.POSITIVE_INFINITY,
        membersCount: 1,
        lookingFor: [],
      },
    ]);
    assert.deepEqual(rec.roleNames, { goalkeeper: "Вратарь" });
  });

  it("онлайн без координат остаётся без координат", () => {
    const rec = toRecEvent(
      entity({
        locationType: "online",
        latitude: null,
        longitude: null,
      } as unknown as Partial<ActivityEvent>),
      [],
    );
    assert.equal(rec.latitude, null);
    assert.equal(rec.longitude, null);
    assert.equal(rec.locationType, "online");
  });
});
