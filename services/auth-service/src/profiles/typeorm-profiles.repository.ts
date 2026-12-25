import { EntityManager } from "typeorm";
import { ApiException } from "../common/api-exception";
import { isForeignKeyViolation } from "../persistence/pg-errors";
import { SkillLevel } from "./profile-enums";
import {
  InterestChanges,
  ProfileChanges,
  ProfilesRepository,
  SportInterestView,
} from "./profiles.repository";
import { UserProfile } from "./user-profile.entity";
import { formatMultirange } from "./weekly-time-ranges";

interface InterestRow {
  sport_id: number;
  sport_name: string;
  level: SkillLevel | null;
  role_codes: string[];
}

/**
 * Реализация `ProfilesRepository` на TypeORM. Изменения — одним
 * `INSERT ... ON CONFLICT DO UPDATE`, в `SET` попадают только переданные
 * поля, поэтому параллельные частичные правки разных полей не затирают
 * друг друга.
 */
export class TypeOrmProfilesRepository implements ProfilesRepository {
  constructor(private readonly manager: EntityManager) {}

  findProfile(userId: number): Promise<UserProfile | null> {
    return this.manager.getRepository(UserProfile).findOneBy({ userId });
  }

  /** Создаёт профиль с включёнными напоминаниями; при конфликте меняет только переданные поля. */
  async saveProfile(
    userId: number,
    changes: ProfileChanges,
    now: Date,
  ): Promise<UserProfile> {
    const assignments = ["updated_at = EXCLUDED.updated_at"];
    if (changes.preferredSpecialGroupIds !== undefined)
      assignments.push(
        "preferred_special_group_ids = EXCLUDED.preferred_special_group_ids",
      );
    if (changes.isPublic !== undefined)
      assignments.push("is_public = EXCLUDED.is_public");
    if (changes.searchRadiusKm !== undefined) {
      assignments.push("search_radius_km = EXCLUDED.search_radius_km");
    }
    if (changes.preferredTimeRanges !== undefined) {
      assignments.push(
        "preferred_time_ranges = EXCLUDED.preferred_time_ranges",
      );
    }
    if (changes.eventReminder24hEnabled !== undefined) {
      assignments.push(
        "event_reminder_24h_enabled = EXCLUDED.event_reminder_24h_enabled",
      );
    }
    if (changes.eventReminder1hEnabled !== undefined) {
      assignments.push(
        "event_reminder_1h_enabled = EXCLUDED.event_reminder_1h_enabled",
      );
    }
    if (changes.onboardingCompleted === true) {
      assignments.push(
        "onboarding_completed_at = COALESCE(user_profiles.onboarding_completed_at, EXCLUDED.onboarding_completed_at)",
      );
    } else if (changes.onboardingCompleted === false) {
      assignments.push("onboarding_completed_at = NULL");
    }
    await this.manager.query(
      `INSERT INTO user_profiles (user_id, search_radius_km, preferred_time_ranges, onboarding_completed_at, updated_at, event_reminder_24h_enabled, event_reminder_1h_enabled, is_public, preferred_special_group_ids)
       VALUES ($1, $2, $3::int4multirange, $4, $5, $6, $7, $8, $9::integer[])
       ON CONFLICT (user_id) DO UPDATE SET ${assignments.join(", ")}`,
      [
        userId,
        changes.searchRadiusKm ?? null,
        formatMultirange(changes.preferredTimeRanges ?? []),
        changes.onboardingCompleted === true ? now : null,
        now,
        changes.eventReminder24hEnabled ?? true,
        changes.eventReminder1hEnabled ?? true,
        changes.isPublic ?? false,
        changes.preferredSpecialGroupIds ?? [],
      ],
    );
    const profile = await this.findProfile(userId);
    if (!profile) {
      throw new Error(`Профиль пользователя ${userId} не найден после записи`);
    }
    return profile;
  }

  async listInterests(userId: number): Promise<SportInterestView[]> {
    const rows: InterestRow[] = await this.manager.query(
      `SELECT i.sport_id, s.name AS sport_name, i.level, i.role_codes
       FROM user_sport_interests i
       JOIN sports s ON s.id = i.sport_id
       WHERE i.user_id = $1 AND s.is_admin_defined
       ORDER BY s.name ASC, s.id ASC`,
      [userId],
    );
    return rows.map((row) => ({
      sport: { id: Number(row.sport_id), name: row.sport_name },
      level: row.level,
      roleCodes: row.role_codes,
    }));
  }

  async saveInterest(
    userId: number,
    sportId: number,
    changes: InterestChanges,
  ): Promise<void> {
    const assignments: string[] = [];
    if (changes.level !== undefined) {
      assignments.push("level = EXCLUDED.level");
    }
    if (changes.roleCodes !== undefined) {
      assignments.push("role_codes = EXCLUDED.role_codes");
    }
    const onConflict =
      assignments.length > 0
        ? `DO UPDATE SET ${assignments.join(", ")}`
        : "DO NOTHING";
    try {
      await this.manager.query(
        `INSERT INTO user_sport_interests (user_id, sport_id, level, role_codes)
         VALUES ($1, $2, $3, $4::jsonb)
         ON CONFLICT (user_id, sport_id) ${onConflict}`,
        [
          userId,
          sportId,
          changes.level ?? null,
          JSON.stringify(changes.roleCodes ?? []),
        ],
      );
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw ApiException.notFound("Вид спорта не найден");
      }
      throw error;
    }
  }

  async deleteInterest(userId: number, sportId: number): Promise<void> {
    await this.manager.query(
      `DELETE FROM user_sport_interests WHERE user_id = $1 AND sport_id = $2`,
      [userId, sportId],
    );
  }
}
