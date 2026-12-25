import { Column, Entity, PrimaryColumn } from "typeorm";
import {
  WeeklyTimeRange,
  weeklyTimeRangesTransformer,
} from "./weekly-time-ranges";

/**
 * Настройки подбора участника. Строка создаётся при первом изменении
 * профиля; до этого действуют значения по умолчанию. `searchRadiusKm`
 * равен `null`, пока участник не выбрал радиус явно. Точка пользователя
 * не хранится — её передаёт фронт в запросе.
 */
@Entity("user_profiles")
export class UserProfile {
  @Column({ type: "boolean", name: "is_public", default: false })
  isPublic?: boolean;

  @PrimaryColumn({ type: "int", name: "user_id" })
  userId!: number;

  @Column({ type: "int", name: "search_radius_km", nullable: true })
  searchRadiusKm!: number | null;

  /** Удобное время: минуты недели по Москве, канонический вид (см. `normalizeRanges`). */
  @Column({
    type: "int4multirange",
    name: "preferred_time_ranges",
    default: () => "'{}'::int4multirange",
    transformer: weeklyTimeRangesTransformer,
  })
  preferredTimeRanges!: WeeklyTimeRange[];

  @Column({
    type: "timestamptz",
    name: "onboarding_completed_at",
    nullable: true,
  })
  onboardingCompletedAt!: Date | null;

  @Column({
    type: "boolean",
    name: "event_reminder_24h_enabled",
    default: true,
  })
  eventReminder24hEnabled = true;

  @Column({ type: "boolean", name: "event_reminder_1h_enabled", default: true })
  eventReminder1hEnabled = true;

  /** Приватные предпочтения адаптации; никогда не включаются в публичные проекции. */
  @Column({
    type: "int",
    array: true,
    name: "preferred_special_group_ids",
    default: () => "'{}'::integer[]",
  })
  preferredSpecialGroupIds?: number[];

  @Column({ type: "timestamptz", name: "updated_at" })
  updatedAt!: Date;
}
