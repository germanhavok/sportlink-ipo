import { ParticipationStatus } from "../../participations/participation-status.enum";
import { SkillLevel } from "../../profiles/profile-enums";
import { FeedbackType } from "../feedback.enums";
import { feedbackMultipliers } from "./feedback";
import { distanceFactor, formatDistanceReason, haversineKm } from "./geo";
import {
  BEGINNER_LEVEL_FLOOR,
  DISTANCE_REASON_MIN,
  HARD_DISTANCE_FACTOR,
  LEVEL_DOWN_PENALTY,
  LEVEL_UP_PENALTY,
  MAX_SCORE,
  ONLINE_DISTANCE_FACTOR,
  SPORT_REASON_MIN,
  SPECIAL_GROUP_BONUS,
  TIME_REASON_MIN,
  UNKNOWN_LEVEL_WEIGHTS,
  URGENT_SPOTS_MAX,
  WAITLIST_MULTIPLIER,
  WEIGHTS,
} from "./scoring.constants";
import {
  EventScore,
  FeedbackMultipliers,
  GeoPoint,
  RecEvent,
  RecInterest,
  RecUser,
  RecommendationEligibility,
  ScoreComponent,
} from "./scoring.types";
import { eventEnd, formatTimeReason, timeShare } from "./weekly-time";

export const LEVEL_RANK: Record<SkillLevel, number> = {
  [SkillLevel.Beginner]: 0,
  [SkillLevel.Intermediate]: 1,
  [SkillLevel.Advanced]: 2,
};
export const LEVEL_LABELS: Record<SkillLevel, string> = {
  [SkillLevel.Beginner]: "Новичок",
  [SkillLevel.Intermediate]: "Любитель",
  [SkillLevel.Advanced]: "Опытный",
};

const ACTIVE_PARTICIPATION: ReadonlySet<ParticipationStatus> = new Set([
  ParticipationStatus.Pending,
  ParticipationStatus.Confirmed,
  ParticipationStatus.Waitlisted,
]);

/** Интерес к виду спорта мероприятия; у своего варианта интересов не бывает. */
export function interestFor(
  user: Pick<RecUser, "interests">,
  event: Pick<RecEvent, "sport">,
): RecInterest | null {
  if (!event.sport.isAdminDefined) return null;
  return (
    user.interests.find((interest) => interest.sportId === event.sport.id) ??
    null
  );
}

/** Возвращает расстояние до офлайн-мероприятия; без точки поиска или координат возвращает null. */
export function eventDistanceKm(
  event: RecEvent,
  point: GeoPoint | null,
): number | null {
  if (
    point === null ||
    event.locationType !== "offline" ||
    event.latitude === null ||
    event.longitude === null
  ) {
    return null;
  }
  return haversineKm(point, { lat: event.latitude, lng: event.longitude });
}

/** Запись открыта: до начала или, с поздним входом, до окончания. */
export function registrationOpen(event: RecEvent, now: Date): boolean {
  if (now.getTime() >= eventEnd(event).getTime()) return false;
  return event.allowLateJoin || now.getTime() < event.startsAt.getTime();
}

/**
 * Жёсткие фильтры шага 1 в 04 — кроме порога `S ≥ 20`, который
 * применяется после подсчёта. Правило «чужой вид — только для новичков»
 * действует, когда у участника есть интересы (иначе — холодный старт).
 * Возраст проверяет только при явном значении. Строгий радиус исключает
 * офлайн-мероприятия без координат; предпочтительный не отсекает по расстоянию.
 */
export function passesHardFilters(
  user: RecUser,
  event: RecEvent,
  point: GeoPoint | null,
  now: Date,
  multipliers: FeedbackMultipliers = feedbackMultipliers(user, now),
  eligibility: RecommendationEligibility = {},
): boolean {
  if (event.status !== "published" || !registrationOpen(event, now))
    return false;
  if (event.spotsLeft === 0 && !event.waitlistEnabled) return false;
  if (user.userId !== null && event.organizerUserId === user.userId)
    return false;
  if (
    user.participations.some(
      (item) =>
        item.eventId === event.id && ACTIVE_PARTICIPATION.has(item.status),
    )
  ) {
    return false;
  }
  if (user.bannedEventIds.includes(event.id)) return false;
  if (
    eligibility.age !== undefined &&
    ((event.minAge != null && eligibility.age < event.minAge) ||
      (event.maxAge != null && eligibility.age > event.maxAge))
  ) {
    return false;
  }
  if (
    user.feedback.some(
      (item) =>
        item.eventId === event.id && item.type === FeedbackType.NotInterested,
    )
  ) {
    return false;
  }
  const distance = eventDistanceKm(event, point);
  const radius = user.radiusKm * multipliers.radiusShare;
  if (
    eligibility.radiusMode === "strict" &&
    (point === null ||
      (event.locationType === "offline" &&
        (distance === null || distance > user.radiusKm)))
  ) {
    return false;
  }
  if (
    eligibility.radiusMode === undefined &&
    distance !== null &&
    distance > HARD_DISTANCE_FACTOR * radius
  )
    return false;
  if (
    user.interests.length > 0 &&
    !interestFor(user, event) &&
    !event.beginnerFriendly
  ) {
    return false;
  }
  return true;
}

interface LevelResult {
  factor: number;
  code: "level" | "beginner" | null;
}

function knownLevelFactor(
  rank: number,
  event: Pick<RecEvent, "levelMin" | "levelMax">,
  levelMultiplier: number,
): { factor: number; inRange: boolean } {
  const up =
    event.levelMin === null
      ? 0
      : Math.max(LEVEL_RANK[event.levelMin] - rank, 0);
  const down =
    event.levelMax === null
      ? 0
      : Math.max(rank - LEVEL_RANK[event.levelMax], 0);
  const raw = Math.max(
    0,
    1 - LEVEL_UP_PENALTY * up - LEVEL_DOWN_PENALTY * down,
  );
  const inRange = up === 0 && down === 0;
  return { factor: inRange ? raw : raw * levelMultiplier, inRange };
}

/**
 * `f_ур`: несимметричный штраф за выход из диапазона, ожидание по вероятным
 * уровням, если уровень не указан, и правило «Подходит новичкам».
 */
export function levelFactor(
  interest: RecInterest | null,
  event: Pick<RecEvent, "levelMin" | "levelMax" | "beginnerFriendly">,
  levelMultiplier = 1,
): LevelResult {
  const beginnerCode = event.beginnerFriendly ? "beginner" : null;
  if (!interest) return { factor: BEGINNER_LEVEL_FLOOR, code: beginnerCode };

  if (interest.level === null) {
    const expected = UNKNOWN_LEVEL_WEIGHTS.reduce(
      (sum, weight, rank) =>
        sum + weight * knownLevelFactor(rank, event, levelMultiplier).factor,
      0,
    );
    return event.beginnerFriendly
      ? { factor: Math.max(expected, BEGINNER_LEVEL_FLOOR), code: "beginner" }
      : { factor: expected, code: null };
  }

  const rank = LEVEL_RANK[interest.level];
  const { factor, inRange } = knownLevelFactor(rank, event, levelMultiplier);
  if (inRange) return { factor, code: "level" };
  if (event.beginnerFriendly && rank === LEVEL_RANK[SkillLevel.Beginner]) {
    return { factor: Math.max(factor, BEGINNER_LEVEL_FLOOR), code: "beginner" };
  }
  return { factor, code: null };
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLocaleLowerCase("ru-RU") + text.slice(1);
}

function upperFirst(text: string): string {
  return text.charAt(0).toLocaleUpperCase("ru-RU") + text.slice(1);
}

/** Роль из интереса, для которой есть свободное место или команда с «Ищем: …». */
export function matchedRole(
  interest: RecInterest | null,
  event: Pick<RecEvent, "roleSlots" | "teams" | "roleNames">,
): string | null {
  if (!interest) return null;
  const open = new Set<string>();
  for (const slot of event.roleSlots) {
    if (slot.taken < slot.capacity) open.add(slot.code);
  }
  for (const team of event.teams) {
    if (team.membersCount < team.capacity) {
      for (const code of team.lookingFor) open.add(code);
    }
  }
  const code = interest.roleCodes.find((item) => open.has(item));
  if (code === undefined) return null;
  return (
    event.roleSlots.find((slot) => slot.code === code)?.name ??
    event.roleNames[code] ??
    code
  );
}

/** Совпадение приватной настройки: только персональные рекомендации. */
export function matchesSpecialGroup(user: RecUser, event: RecEvent): boolean {
  return (
    user.userId !== null &&
    event.specialGroupId != null &&
    (user.preferredSpecialGroupIds ?? []).includes(event.specialGroupId)
  );
}

function spotsText(spotsLeft: number): string {
  return spotsLeft === 1 ? "Осталось 1 место" : `Осталось ${spotsLeft} места`;
}

/**
 * Оценка мероприятия 0–100 (шаг 2 в 04) с вкладом и причиной каждого
 * компонента. Без точки поиска компонент расстояния равен нулю.
 * Жёсткие фильтры не проверяет.
 */
export function scoreEvent(
  user: RecUser,
  event: RecEvent,
  point: GeoPoint | null,
  now: Date,
  multipliers: FeedbackMultipliers = feedbackMultipliers(user, now),
): EventScore {
  const interest = interestFor(user, event);
  const sportMultiplier = multipliers.sport(event.sport.id);
  const showSport = sportMultiplier >= SPORT_REASON_MIN;

  const sportPoints = interest ? WEIGHTS.sport * sportMultiplier : 0;
  const level = levelFactor(interest, event, multipliers.level);
  const levelText =
    !showSport || level.code === null
      ? null
      : level.code === "level" && interest?.level
        ? `Ваш уровень: ${LEVEL_LABELS[interest.level]}`
        : "Подходит новичкам";

  const role = matchedRole(interest, event);
  const roleName = role === null ? null : lowerFirst(role);

  const distance = eventDistanceKm(event, point);
  const online = event.locationType === "online";
  const radius = user.radiusKm * multipliers.radiusShare;
  const distanceF =
    point === null
      ? 0
      : online
        ? ONLINE_DISTANCE_FACTOR
        : distance === null
          ? 0
          : distanceFactor(distance, radius);

  const timeF =
    timeShare(event, user.preferredTimeRanges) *
    multipliers.time(event.startsAt);

  const urgent =
    event.spotsLeft !== null &&
    event.spotsLeft >= 1 &&
    event.spotsLeft <= URGENT_SPOTS_MAX;

  const components: ScoreComponent[] = [
    {
      code: "sport",
      points: sportPoints,
      text:
        interest && showSport ? `Вы занимаетесь: ${event.sport.name}` : null,
    },
    {
      code: level.code ?? "level",
      points: WEIGHTS.level * level.factor * sportMultiplier,
      text: levelText,
    },
    {
      code: "role",
      points: roleName === null ? 0 : WEIGHTS.role,
      text: roleName === null ? null : `Нужен ${roleName} — вы ${roleName}`,
    },
    {
      code: online ? "online" : "distance",
      points: WEIGHTS.distance * distanceF,
      text: online
        ? "Онлайн — можно из дома"
        : distance !== null && distanceF >= DISTANCE_REASON_MIN
          ? formatDistanceReason(distance)
          : null,
    },
    {
      code: "time",
      points: WEIGHTS.time * timeF,
      text:
        timeF >= TIME_REASON_MIN
          ? `${upperFirst(formatTimeReason(event.startsAt, event))} — вам удобно`
          : null,
    },
    {
      code: "special_group",
      points: matchesSpecialGroup(user, event) ? SPECIAL_GROUP_BONUS : 0,
      text:
        matchesSpecialGroup(user, event) && event.specialGroup
          ? `Подходит для: ${event.specialGroup.name}`
          : null,
    },
    {
      code: "spots",
      points: urgent ? WEIGHTS.spots : 0,
      text:
        urgent && event.spotsLeft !== null ? spotsText(event.spotsLeft) : null,
    },
    {
      code: "verified",
      points: event.organizationVerified ? WEIGHTS.trust : 0,
      text: event.organizationVerified ? "Проверенная организация" : null,
    },
  ];

  const sum = components.reduce((total, item) => total + item.points, 0);
  const waitlist = event.spotsLeft === 0 ? WAITLIST_MULTIPLIER : 1;
  const score = Math.min(MAX_SCORE, sum * waitlist * multipliers.rating(event));
  return { score, components };
}
