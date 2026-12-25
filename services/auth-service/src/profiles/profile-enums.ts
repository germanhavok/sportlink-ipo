/**
 * Уровень участника в виде спорта: «Новичок / Любитель / Опытный».
 */
export enum SkillLevel {
  Beginner = "beginner",
  Intermediate = "intermediate",
  Advanced = "advanced",
}

/**
 * Шаг пошагового заполнения профиля, который ещё не пройден.
 */
export enum ProfileStep {
  Sports = "sports",
  Times = "times",
  Radius = "radius",
  Level = "level",
}

/** Порядок шагов: в нём фронт задаёт следующий вопрос. */
export const PROFILE_STEPS: readonly ProfileStep[] = [
  ProfileStep.Sports,
  ProfileStep.Times,
  ProfileStep.Radius,
  ProfileStep.Level,
];

export const DEFAULT_SEARCH_RADIUS_KM = 10;
export const MIN_SEARCH_RADIUS_KM = 1;
export const MAX_SEARCH_RADIUS_KM = 50;
export const MAX_ROLE_CODES = 5;
export const MAX_ROLE_CODE_LENGTH = 40;
