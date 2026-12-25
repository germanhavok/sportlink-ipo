import assert from "node:assert/strict";
import { ParticipationStatus } from "../participations/participation-status.enum";
import { SkillLevel } from "../profiles/profile-enums";
import {
  FeedbackReason,
  FeedbackType,
} from "../recommendations/feedback.enums";
import { MOSCOW_CENTER } from "../recommendations/scoring/scoring.constants";
import {
  GeoPoint,
  RankedEvent,
  RecEvent,
  RecFeedback,
  RecInterest,
  RecUser,
  WeeklyTimeRange,
} from "../recommendations/scoring/scoring.types";

/**
 * Общие условия таблицы приёмочных кейсов в 04: «сейчас» — чт 22.10.2026
 * 10:00 МСК, точка — центр Москвы, расстояния — по меридиану.
 */
export const NOW = msk("2026-10-22T10:00");
export const POINT: GeoPoint = MOSCOW_CENTER;
export const DAY_MS = 24 * 60 * 60 * 1000;

export const SAT_10 = msk("2026-10-24T10:00");
export const FRI_19 = msk("2026-10-23T19:00");
export const TUE_14 = msk("2026-10-27T14:00");

export const L = SkillLevel;

export const SPORTS = {
  football: { id: 1, name: "Футбол", isAdminDefined: true },
  running: { id: 2, name: "Бег", isAdminDefined: true },
  yoga: { id: 3, name: "Йога", isAdminDefined: true },
  chess: { id: 4, name: "Шахматы", isAdminDefined: true },
  tennis: { id: 5, name: "Теннис", isAdminDefined: true },
  esports: { id: 6, name: "Киберспорт", isAdminDefined: true },
  padel: { id: 100, name: "Падел", isAdminDefined: false },
} as const;

/** Чипы удобного времени из 02, раздел 1.1. */
export const WEEKEND_MORNING: WeeklyTimeRange[] = [
  { from: 7560, to: 7920 },
  { from: 9000, to: 9360 },
];
export const WEEKDAY_MORNING: WeeklyTimeRange[] = [0, 1, 2, 3, 4].map((d) => ({
  from: d * 1440 + 360,
  to: d * 1440 + 720,
}));
export const WEEKDAY_EVENING: WeeklyTimeRange[] = [0, 1, 2, 3, 4].map((d) => ({
  from: d * 1440 + 1020,
  to: d * 1440 + 1380,
}));

/** Время по Москве: `msk("2026-10-24T10:00")`. */
export function msk(local: string): Date {
  return new Date(`${local}:00+03:00`);
}

export function daysAgo(days: number): Date {
  return new Date(NOW.getTime() - days * DAY_MS);
}

/** Точка в `km` к северу от `from` (по меридиану расстояние точное). */
export function northOf(km: number, from: GeoPoint = POINT): GeoPoint {
  return { lat: from.lat + (km / 6371) * (180 / Math.PI), lng: from.lng };
}

export function interest(
  sport: { id: number },
  level: SkillLevel | null,
  roleCodes: string[] = [],
): RecInterest {
  return { sportId: sport.id, level, roleCodes };
}

export function user(overrides: Partial<RecUser> = {}): RecUser {
  return {
    userId: 1,
    interests: [],
    preferredTimeRanges: [],
    preferredSpecialGroupIds: [],
    radiusKm: 10,
    feedback: [],
    participations: [],
    bannedEventIds: [],
    ...overrides,
  };
}

let refusalId = 10_000;

export function refusal(
  reason: FeedbackReason,
  ageDays: number,
  overrides: Partial<RecFeedback> = {},
): RecFeedback {
  refusalId += 1;
  return {
    eventId: refusalId,
    type: FeedbackType.NotInterested,
    reason,
    createdAt: daysAgo(ageDays),
    sportId: SPORTS.football.id,
    startsAt: msk("2026-10-17T10:00"),
    ...overrides,
  };
}

type EventOverrides = Partial<RecEvent> & { km?: number };

/** Мероприятие по общим условиям 04: офлайн в 1 км, сб 10:00, 90 минут. */
export function event(overrides: EventOverrides = {}): RecEvent {
  const { km = 1, ...rest } = overrides;
  const at = northOf(km);
  const base: RecEvent = {
    id: 1,
    status: "published",
    specialGroupId: null,
    specialGroup: null,
    sport: SPORTS.football,
    organizerUserId: 999,
    organizationVerified: false,
    locationType: "offline",
    latitude: at.lat,
    longitude: at.lng,
    startsAt: SAT_10,
    endsAt: null,
    durationMinutes: 90,
    allowLateJoin: false,
    levelMin: null,
    levelMax: null,
    beginnerFriendly: false,
    spotsLeft: null,
    waitlistEnabled: false,
    participantsCount: 0,
    roleSlots: [],
    teams: [],
    roleNames: {},
  };
  const result = { ...base, ...rest };
  if (result.locationType === "online") {
    result.latitude = null;
    result.longitude = null;
  }
  return result;
}

export function active(eventId: number, status: ParticipationStatus) {
  return { eventId, status };
}

/** Проверяет `S` с точностью 0,01, `round(S)` и тексты причин по порядку. */
export function assertRanked(
  actual: RankedEvent | undefined,
  rawScore: number,
  score: number,
  reasons: string[],
): void {
  assert.ok(actual, "мероприятие должно быть в подборке");
  assert.ok(
    Math.abs(actual.rawScore - rawScore) <= 0.01,
    `S = ${actual.rawScore}, ожидалось ${rawScore}`,
  );
  assert.equal(actual.score, score);
  assert.deepEqual(
    actual.reasons.map((reason) => reason.text),
    reasons,
  );
}
