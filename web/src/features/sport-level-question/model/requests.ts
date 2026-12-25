import type { ISkillLevel } from '@/entities/event';
import { buildInterestUpdate } from '@/features/participant-profile/model/requests';
import type { IUpsertSportInterest } from '@/shared/api/profile/model/types';

export interface ISportLevelAnswer {
  level: ISkillLevel;
  /** Роли, отмеченные на шаге «Кем играете?»; `null` — шаг пропущен или его не было. */
  selectedRoleCodes: readonly string[] | null;
}

/**
 * Тело `PUT /me/sports/{sportId}` после ответа. Уже сохранённые роли не теряются:
 * без шага ролей уходят как были, с шагом — заменяются выбором только среди ролей шаблона.
 */
export const buildSportLevelBody = (
  { level, selectedRoleCodes }: ISportLevelAnswer,
  savedRoleCodes: readonly string[],
  availableRoleCodes: readonly string[],
): IUpsertSportInterest => {
  if (selectedRoleCodes === null) {
    return { level, roleCodes: [...savedRoleCodes] };
  }

  return { ...buildInterestUpdate(level, selectedRoleCodes, savedRoleCodes, availableRoleCodes), level };
};

/** Роли из профиля, которые можно показать отмеченными на шаге «Кем играете?». */
export const getInitialRoleCodes = (savedRoleCodes: readonly string[], availableRoleCodes: readonly string[]) =>
  savedRoleCodes.filter((code) => availableRoleCodes.includes(code));

/** После выбора уровня спрашивает роли шаблона, только если роль ещё не выбрана при записи. */
export const getStepAfterLevel = (availableRoleCodes: readonly string[], hasSelectedRole = false): 'roles' | 'save' =>
  !hasSelectedRole && availableRoleCodes.length > 0 ? 'roles' : 'save';
