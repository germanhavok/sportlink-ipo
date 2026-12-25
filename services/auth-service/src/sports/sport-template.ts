import { Column } from "typeorm";
import { ApiException } from "../common/api-exception";
import { RegistrationMode } from "../events/activity-format";
import { SkillLevel } from "../profiles/profile-enums";

export enum LocationType {
  Offline = "offline",
  Online = "online",
}
export enum SportTemplateField {
  Format = "format",
  RegistrationMode = "registrationMode",
  LocationType = "locationType",
  MinAge = "minAge",
  MaxAge = "maxAge",
  LevelMin = "levelMin",
  LevelMax = "levelMax",
  AllowLateJoin = "allowLateJoin",
  TeamCount = "teamCount",
  TeamSize = "teamSize",
  Roles = "roles",
}
export interface SportRole {
  code: string;
  name: string;
  defaultCount: number;
}

/** Хранит шаблон в колонках sports; значения копируются в новые мероприятия. */
export class SportTemplate {
  @Column({ type: "text", name: "default_registration_mode", nullable: true })
  registrationMode: RegistrationMode | null = null;
  @Column({ type: "int", name: "default_min_participants", nullable: true })
  minParticipants: number | null = null;
  @Column({ type: "int", name: "default_max_participants", nullable: true })
  maxParticipants: number | null = null;
  @Column({ type: "int", name: "default_team_count", nullable: true })
  teamCount: number | null = null;
  @Column({ type: "int", name: "default_team_size", nullable: true })
  teamSize: number | null = null;
  @Column({ type: "text", name: "default_level_min", nullable: true })
  levelMin: SkillLevel | null = null;
  @Column({ type: "text", name: "default_level_max", nullable: true })
  levelMax: SkillLevel | null = null;
  @Column({ type: "int", name: "default_min_age", nullable: true })
  minAge: number | null = null;
  @Column({ type: "int", name: "default_max_age", nullable: true })
  maxAge: number | null = null;
  @Column({ type: "int", name: "default_duration_minutes", nullable: true })
  durationMinutes: number | null = null;
  @Column({ type: "text", name: "default_conditions", nullable: true })
  conditions: string | null = null;
  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  equipment: string[] = [];
  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  roles: SportRole[] = [];
  @Column({
    type: "boolean",
    name: "beginner_friendly_default",
    nullable: true,
    default: true,
  })
  beginnerFriendly: boolean | null = true;
  @Column({
    type: "boolean",
    name: "allow_late_join_default",
    nullable: true,
    default: false,
  })
  allowLateJoin: boolean | null = false;
  @Column({
    type: "text",
    name: "default_location_type",
    nullable: true,
    default: "offline",
  })
  locationType: LocationType | null = LocationType.Offline;
  @Column({
    type: "jsonb",
    name: "locked_fields",
    default: () => "'[]'::jsonb",
  })
  lockedFields: SportTemplateField[] = [];
}

/** Проверяет диапазоны объединённого шаблона, в том числе при частичном PATCH. */
export function mergeSportTemplate(
  current: SportTemplate | undefined,
  changes: Partial<SportTemplate> = {},
): SportTemplate {
  const template = Object.assign(
    new SportTemplate(),
    current,
    Object.fromEntries(
      Object.entries(changes).filter(([, value]) => value !== undefined),
    ),
  );
  const levels = Object.values(SkillLevel);
  for (const [min, max] of [
    [template.minParticipants, template.maxParticipants],
    [template.minAge, template.maxAge],
    [
      template.levelMin == null ? null : levels.indexOf(template.levelMin),
      template.levelMax == null ? null : levels.indexOf(template.levelMax),
    ],
  ]) {
    if (min != null && max != null && min > max)
      throw ApiException.badRequest(
        "Минимум шаблона не может быть больше максимума",
      );
  }
  if (
    new Set(template.roles.map((role) => role.code)).size !==
    template.roles.length
  )
    throw ApiException.badRequest("Коды ролей не должны повторяться");
  return template;
}
