import { PROFILE_STEPS, ProfileStep, SkillLevel } from "./profile-enums";

export interface ProfileCompletenessInput {
  /** Радиус, выбранный явно; `null` — участник его не задавал. */
  searchRadiusKm: number | null;
  preferredTimeRanges: readonly unknown[];
  interests: ReadonlyArray<{ level: SkillLevel | null }>;
}

export interface ProfileCompleteness {
  missingSteps: ProfileStep[];
  /** 0, 25, 50, 75 или 100 — по 25 за каждый пройденный шаг. */
  completeness: number;
}

/**
 * Считает незаполненные шаги профиля и заполненность в процентах.
 *
 * - `sports` — нет ни одного интереса;
 * - `times` — не указано удобное время;
 * - `radius` — радиус не задан явно;
 * - `level` — есть интерес без уровня или интересов нет вовсе (уровень
 *   не по чему указать, поэтому пустой профиль даёт 0 %).
 *
 * Шаги возвращаются в порядке `PROFILE_STEPS`.
 */
export function computeProfileCompleteness(
  input: ProfileCompletenessInput,
): ProfileCompleteness {
  const missing = new Set<ProfileStep>();
  if (input.interests.length === 0) {
    missing.add(ProfileStep.Sports);
    missing.add(ProfileStep.Level);
  } else if (input.interests.some((interest) => interest.level === null)) {
    missing.add(ProfileStep.Level);
  }
  if (input.preferredTimeRanges.length === 0) {
    missing.add(ProfileStep.Times);
  }
  if (input.searchRadiusKm === null) {
    missing.add(ProfileStep.Radius);
  }
  const missingSteps = PROFILE_STEPS.filter((step) => missing.has(step));
  const done = PROFILE_STEPS.length - missingSteps.length;
  return {
    missingSteps,
    completeness: (done * 100) / PROFILE_STEPS.length,
  };
}
