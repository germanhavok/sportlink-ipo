import { ParticipationStatus } from "../../participations/participation-status.enum";
import { SkillLevel } from "../../profiles/profile-enums";
import type { WeeklyTimeRange } from "../../profiles/weekly-time-ranges";
import { FeedbackReason, FeedbackType } from "../feedback.enums";

export type { WeeklyTimeRange };

/** Точка в градусах WGS 84. */
export interface GeoPoint {
  lat: number;
  lng: number;
}

/** Проверки запроса, дополняющие прежние правила подбора без изменения весов. */
export interface RecommendationEligibility {
  age?: number;
  radiusMode?: "preferred" | "strict";
}

/** Интерес участника к официальному виду спорта. */
export interface RecInterest {
  sportId: number;
  level: SkillLevel | null;
  roleCodes: readonly string[];
}

/**
 * Отзыв участника о мероприятии вместе с полями этого мероприятия,
 * от которых зависит учёт отказа.
 */
export interface RecFeedback {
  eventId: number;
  type: FeedbackType;
  reason: FeedbackReason | null;
  createdAt: Date;
  sportId: number;
  startsAt: Date;
  organizerUserId?: number | null;
}

export interface RecParticipation {
  eventId: number;
  status: ParticipationStatus;
}

/**
 * Снимок участника для подсчёта. Гость — `userId = null` и пустые списки.
 */
export interface RecUser {
  userId: number | null;
  interests: readonly RecInterest[];
  preferredSpecialGroupIds?: readonly number[];
  preferredTimeRanges: readonly WeeklyTimeRange[];
  radiusKm: number;
  feedback: readonly RecFeedback[];
  participations: readonly RecParticipation[];
  bannedEventIds: readonly number[];
}

export type RecEventStatus =
  "published" | "cancelled" | "unpublished" | "deleted";
export type RecLocationType = "offline" | "online";

export interface RecRoleSlot {
  code: string;
  name: string;
  capacity: number;
  taken: number;
}

export interface RecTeam {
  capacity: number;
  membersCount: number;
  /** Коды ролей из объявления «Ищем: …». */
  lookingFor: readonly string[];
}

/**
 * Поля мероприятия (EventDto и связанные таблицы), нужные для подсчёта.
 */
export interface RecEvent {
  minAge?: number | null;
  maxAge?: number | null;
  specialGroupId?: number | null;
  specialGroup?: { id: number; name: string } | null;
  id: number;
  status: RecEventStatus;
  sport: { id: number; name: string; isAdminDefined: boolean };
  organizerUserId: number;
  /** Мероприятие от допущенной организации. */
  organizationVerified: boolean;
  locationType: RecLocationType;
  /** Координаты офлайн-мероприятия; у онлайна — null. */
  latitude: number | null;
  longitude: number | null;
  startsAt: Date;
  endsAt: Date | null;
  /** Длительность из шаблона вида спорта — если нет `endsAt`. */
  durationMinutes: number | null;
  allowLateJoin: boolean;
  levelMin: SkillLevel | null;
  levelMax: SkillLevel | null;
  beginnerFriendly: boolean;
  /** Свободные места; null — без лимита. */
  spotsLeft: number | null;
  waitlistEnabled: boolean;
  participantsCount: number;
  roleSlots: readonly RecRoleSlot[];
  teams: readonly RecTeam[];
  /** Названия ролей шаблона вида спорта по коду — для «Ищем: …» без слота. */
  roleNames: Readonly<Record<string, string>>;
}

/** Код причины в ответе `GET /recommendations/events`. */
export type ReasonCode =
  | "sport"
  | "level"
  | "beginner"
  | "role"
  | "distance"
  | "online"
  | "time"
  | "special_group"
  | "spots"
  | "verified"
  | "soon"
  | "popular";

export interface ScoreComponent {
  code: ReasonCode;
  /** Вклад компонента в `S` до множителей листа ожидания и оценок. */
  points: number;
  /** Текст причины; null — условие показа не выполнено. */
  text: string | null;
}

export interface EventScore {
  /** Неокруглённый `S`. */
  score: number;
  /** Компоненты в порядке строк таблицы шага 2. */
  components: ScoreComponent[];
}

export interface Reason {
  code: ReasonCode;
  text: string;
}

export interface RankedEvent<E extends RecEvent = RecEvent> {
  event: E;
  /** `round(S)` — отдаётся пользователю. */
  score: number;
  /** Неокруглённый `S`: по нему сортировка и порог. */
  rawScore: number;
  reasons: Reason[];
}

/**
 * Множители отказов (шаг 3). Те, что зависят от вида спорта или времени
 * мероприятия, — функции.
 */
export interface FeedbackMultipliers {
  sport(sportId: number): number;
  level: number;
  time(startsAt: Date): number;
  /** Доля радиуса после отказов «Далеко»: `R_эфф = R · radiusShare`. */
  radiusShare: number;
  /** `m_оценки` по «Понравилось» / «Не понравилось» (P2). */
  rating(event: Pick<RecEvent, "sport" | "organizerUserId">): number;
}
