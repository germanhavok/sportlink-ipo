import { SkillLevel } from "./profile-enums";
import { UserProfile } from "./user-profile.entity";
import { WeeklyTimeRange } from "./weekly-time-ranges";

export interface ProfileChanges {
  isPublic?: boolean;
  preferredSpecialGroupIds?: number[];
  searchRadiusKm?: number;
  eventReminder24hEnabled?: boolean;
  eventReminder1hEnabled?: boolean;
  /** Уже проверенные и нормализованные диапазоны (`normalizeRanges`). */
  preferredTimeRanges?: WeeklyTimeRange[];
  /**
   * `true` отмечает знакомство пройденным (повторная отметка сохраняет
   * первое время), `false` сбрасывает отметку.
   */
  onboardingCompleted?: boolean;
}

export interface InterestChanges {
  /** `null` стирает уровень; отсутствие поля оставляет текущее значение. */
  level?: SkillLevel | null;
  /** Отсутствие поля оставляет текущие роли. */
  roleCodes?: string[];
}

export interface SportInterestView {
  sport: { id: number; name: string };
  level: SkillLevel | null;
  roleCodes: string[];
}

/**
 * Хранилище профиля участника и его интересов к видам спорта. Изменения —
 * upsert: строки создаются при первой записи.
 */
export interface ProfilesRepository {
  findProfile(userId: number): Promise<UserProfile | null>;
  /** Создаёт или частично обновляет профиль; меняет только переданные поля. */
  saveProfile(
    userId: number,
    changes: ProfileChanges,
    now: Date,
  ): Promise<UserProfile>;
  /** Интересы к видам справочника с названием вида спорта, по названию. */
  listInterests(userId: number): Promise<SportInterestView[]>;
  /**
   * Создаёт интерес или меняет переданные поля существующего.
   *
   * @throws ApiException 404, если вида спорта нет
   */
  saveInterest(
    userId: number,
    sportId: number,
    changes: InterestChanges,
  ): Promise<void>;
  /** Удаляет интерес; отсутствующий интерес — не ошибка. */
  deleteInterest(userId: number, sportId: number): Promise<void>;
}

export const PROFILES_REPOSITORY = Symbol("PROFILES_REPOSITORY");
