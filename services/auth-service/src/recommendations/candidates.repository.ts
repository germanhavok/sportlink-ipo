import { SkillLevel } from "../profiles/profile-enums";
import { CandidateProfile } from "./scoring/candidates";
import { WeeklyTimeRange } from "./scoring/scoring.types";

/** Сколько строк отбирается в SQL до точного подсчёта (`limit` не больше 50). */
export const MAX_CANDIDATE_ROWS = 200;

/**
 * Что нужно для предварительного отбора: мероприятие, его вид спорта и
 * организатор, а также условия баллов, чтобы SQL отдал лучших первыми.
 */
export interface CandidateQuery {
  eventId: number;
  /** Официальный вид спорта мероприятия: интерес к нему обязателен. */
  sportId: number;
  organizerUserId: number;
  /** Уровни из диапазона мероприятия. */
  levels: readonly SkillLevel[];
  /** Коды ролей, которых не хватает. */
  roleCodes: readonly string[];
  /** Интервал мероприятия в минутах недели по Москве. */
  eventIntervals: readonly WeeklyTimeRange[];
  /** Максимум строк. */
  limit: number;
}

/**
 * Предварительный отбор кандидатов: участники (роль `user`) с интересом к
 * виду спорта, кроме автора, тех, у кого уже есть участие в мероприятии в
 * любом статусе, заблокированных и отметивших «Не подходит».
 */
export interface CandidatesRepository {
  listCandidates(query: CandidateQuery): Promise<CandidateProfile[]>;
}

export const CANDIDATES_REPOSITORY = Symbol("CANDIDATES_REPOSITORY");
