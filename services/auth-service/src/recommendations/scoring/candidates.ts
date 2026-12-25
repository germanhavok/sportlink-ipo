import { SkillLevel } from "../../profiles/profile-enums";
import { normalizeLimit } from "./rank";
import { LEVEL_LABELS, LEVEL_RANK } from "./score-event";
import { MAX_REASONS } from "./scoring.constants";
import { ReasonCode, RecEvent, WeeklyTimeRange } from "./scoring.types";
import {
  eventWeekIntervals,
  formatTimeReason,
  overlapsWeeklyRanges,
} from "./weekly-time";

/**
 * Баллы подбора кандидатов организатору (04, «Подбор кандидатов»). Сумма —
 * 100; расстояние не учитывается: точки пользователей не хранятся.
 */
export const CANDIDATE_WEIGHTS = {
  level: 40,
  role: 30,
  time: 20,
  organizer: 10,
} as const;

/** Код причины кандидата: те же коды, что у рекомендаций, плюс `organizer`. */
export type CandidateReasonCode = ReasonCode | "organizer";

export interface CandidateReason {
  code: CandidateReasonCode;
  text: string;
}

/** Слот роли мероприятия с занятостью по подтверждённым участиям. */
export interface CandidateRoleSlot {
  code: string;
  name: string;
  /** Команда слота; null — слот на всё мероприятие. */
  teamId: number | null;
  capacity: number;
  taken: number;
}

/** Команда мероприятия: свободные места и объявление «Ищем: …». */
export interface CandidateTeam {
  id: number;
  /** null — без лимита. */
  capacity: number | null;
  membersCount: number;
  lookingFor: readonly string[];
}

/** Поля мероприятия, нужные для подбора кандидатов. */
export interface CandidateEvent
  extends Pick<
      RecEvent,
      "startsAt" | "endsAt" | "durationMinutes" | "levelMin" | "levelMax"
    >,
    Partial<Pick<RecEvent, "latitude" | "longitude">> {
  sportName: string;
  roleSlots: readonly CandidateRoleSlot[];
  teams: readonly CandidateTeam[];
  /** Названия ролей шаблона по коду — для «Ищем: …» без слота. */
  roleNames: Readonly<Record<string, string>>;
}

/** Роль, на которую в мероприятии есть свободное место. */
export interface MissingRole {
  code: string;
  name: string;
}

/** Интерес кандидата к виду спорта мероприятия и его профиль. */
export interface CandidateProfile {
  userId: number;
  name: string;
  level: SkillLevel | null;
  roleCodes: readonly string[];
  preferredTimeRanges: readonly WeeklyTimeRange[];
  /** Подтверждённое участие в другом мероприятии этого организатора. */
  attendedOrganizer: boolean;
}

export interface RankedCandidate {
  candidate: CandidateProfile;
  /** 0–100, целое: сумма целых весов. */
  score: number;
  reasons: CandidateReason[];
}

/** Уровни из диапазона мероприятия; пустая граница открыта. */
export function levelsInRange(
  event: Pick<CandidateEvent, "levelMin" | "levelMax">,
): SkillLevel[] {
  const min = event.levelMin === null ? 0 : LEVEL_RANK[event.levelMin];
  const max =
    event.levelMax === null
      ? LEVEL_RANK[SkillLevel.Advanced]
      : LEVEL_RANK[event.levelMax];
  return Object.values(SkillLevel).filter(
    (level) => LEVEL_RANK[level] >= min && LEVEL_RANK[level] <= max,
  );
}

function hasRoom(team: CandidateTeam): boolean {
  return team.capacity === null || team.membersCount < team.capacity;
}

/**
 * Роли, которых не хватает: слоты со свободными местами и «Ищем: …» у
 * команд с местами. С `teamId` — только эта команда (и её слоты), без —
 * всё мероприятие. Порядок — как в мероприятии, без повторов кода.
 */
export function missingRoles(
  event: Pick<CandidateEvent, "roleSlots" | "teams" | "roleNames">,
  teamId?: number,
): MissingRole[] {
  const roles = new Map<string, string>();
  const inScope = (id: number | null) => teamId === undefined || id === teamId;
  for (const slot of event.roleSlots) {
    if (inScope(slot.teamId) && slot.taken < slot.capacity)
      if (!roles.has(slot.code)) roles.set(slot.code, slot.name);
  }
  for (const team of event.teams) {
    if (!inScope(team.id) || !hasRoom(team)) continue;
    for (const code of team.lookingFor) {
      if (!roles.has(code)) roles.set(code, roleName(event, code));
    }
  }
  return [...roles].map(([code, name]) => ({ code, name }));
}

/** Все коды ролей, которые вообще есть в мероприятии (для проверки `roleCode`). */
export function knownRoleCodes(
  event: Pick<CandidateEvent, "roleSlots" | "teams" | "roleNames">,
): Set<string> {
  return new Set([
    ...event.roleSlots.map((slot) => slot.code),
    ...event.teams.flatMap((team) => team.lookingFor),
    ...Object.keys(event.roleNames),
  ]);
}

function roleName(
  event: Pick<CandidateEvent, "roleSlots" | "roleNames">,
  code: string,
): string {
  return (
    event.roleSlots.find((slot) => slot.code === code)?.name ??
    event.roleNames[code] ??
    code
  );
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLocaleLowerCase("ru-RU") + text.slice(1);
}

/**
 * Обратный скоринг кандидата: уровень в диапазоне +40, нужная роль +30,
 * удобное время пересекается с мероприятием +20, уже был у организатора +10.
 * Причины — в порядке убывания веса, не больше трёх; если баллов нет —
 * одна причина «Занимается: <вид спорта>» (интерес обязателен для отбора).
 */
export function scoreCandidate(
  candidate: CandidateProfile,
  event: CandidateEvent,
  missing: readonly MissingRole[],
): { score: number; reasons: CandidateReason[] } {
  const reasons: CandidateReason[] = [];
  let score = 0;
  if (
    candidate.level !== null &&
    levelsInRange(event).includes(candidate.level)
  ) {
    score += CANDIDATE_WEIGHTS.level;
    reasons.push({
      code: "level",
      text: `Уровень: ${LEVEL_LABELS[candidate.level]}`,
    });
  }
  const role = missing.find((item) => candidate.roleCodes.includes(item.code));
  if (role) {
    score += CANDIDATE_WEIGHTS.role;
    reasons.push({ code: "role", text: `Роль: ${lowerFirst(role.name)}` });
  }
  if (
    overlapsWeeklyRanges(
      eventWeekIntervals(event),
      candidate.preferredTimeRanges,
    )
  ) {
    score += CANDIDATE_WEIGHTS.time;
    reasons.push({
      code: "time",
      text: `Удобное время: ${formatTimeReason(event.startsAt, event)}`,
    });
  }
  if (candidate.attendedOrganizer) {
    score += CANDIDATE_WEIGHTS.organizer;
    reasons.push({
      code: "organizer",
      text: "Приходит на ваши мероприятия",
    });
  }
  if (reasons.length === 0)
    reasons.push({ code: "sport", text: `Занимается: ${event.sportName}` });
  return { score, reasons: reasons.slice(0, MAX_REASONS) };
}

/**
 * Кандидаты по убыванию баллов, при равенстве — по `userId`; `limit` — как
 * у рекомендаций (по умолчанию 10, не больше 50).
 */
export function rankCandidates(
  candidates: readonly CandidateProfile[],
  event: CandidateEvent,
  missing: readonly MissingRole[],
  limit?: number,
): RankedCandidate[] {
  return candidates
    .map((candidate) => ({
      candidate,
      ...scoreCandidate(candidate, event, missing),
    }))
    .sort(
      (a, b) => b.score - a.score || a.candidate.userId - b.candidate.userId,
    )
    .slice(0, normalizeLimit(limit));
}
