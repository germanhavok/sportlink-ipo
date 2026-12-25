import type { ISkillLevel } from '@/entities/event';
import { applyTimePresets, isTimePreset } from '@/entities/profile';
import type { IUpdateProfile, IUpsertSportInterest, IWeeklyTimeRange } from '@/shared/api/profile/model/types';
import { localToMoscowWeeklyRanges, moscowToLocalWeeklyRanges } from '@/shared/lib/weekly-time';
import type { IReminderFormValues } from './schema';

export interface ISportsChanges {
  /** Виды спорта, которые нужно добавить в интересы (`PUT /me/sports/{id}` без тела — уровень не трогаем). */
  toAdd: number[];
  /** Виды спорта, которые нужно убрать (`DELETE /me/sports/{id}`). */
  toRemove: number[];
}

/** Что отправить, чтобы интересы стали ровно `selectedIds`; уже сохранённые виды повторно не отправляются. */
export const getSportsChanges = (currentIds: readonly number[], selectedIds: readonly number[]): ISportsChanges => ({
  toAdd: selectedIds.filter((id, index) => !currentIds.includes(id) && selectedIds.indexOf(id) === index),
  toRemove: currentIds.filter((id) => !selectedIds.includes(id)),
});

/** Значения чипов формы (строки) → id видов спорта. */
export const parseSportIds = (values: readonly string[]): number[] =>
  values.map(Number).filter((id) => Number.isInteger(id) && id > 0);

/** Переводит выбранные местные пресеты в московские минуты API, сохраняя время вне пресетов. */
export const buildTimesUpdate = (
  currentRanges: readonly IWeeklyTimeRange[],
  presetValues: readonly string[],
  timeZone?: string,
): IUpdateProfile => ({
  preferredTimeRanges: localToMoscowWeeklyRanges(
    applyTimePresets(moscowToLocalWeeklyRanges(currentRanges, timeZone), presetValues.filter(isTimePreset)),
    timeZone,
  ),
});

/** Тело `PATCH /me/profile` для радиуса; `onboardingCompleted` — когда это последний вопрос знакомства. */
export const buildRadiusUpdate = (radiusValue: string, onboardingCompleted?: boolean): IUpdateProfile => {
  const searchRadiusKm = Number(radiusValue);
  if (!Number.isInteger(searchRadiusKm) || searchRadiusKm <= 0) {
    throw new Error(`Некорректный радиус: ${radiusValue}`);
  }

  return onboardingCompleted === undefined ? { searchRadiusKm } : { searchRadiusKm, onboardingCompleted };
};

/** Собирает частичный PATCH только с настройками напоминаний, сохраняя явный отказ. */
export const buildReminderUpdate = (values: IReminderFormValues) =>
  ({
    eventReminder24hEnabled: values.eventReminder24hEnabled,
    eventReminder1hEnabled: values.eventReminder1hEnabled,
  }) satisfies IUpdateProfile;

const SKILL_LEVELS: readonly string[] = ['beginner', 'intermediate', 'advanced'] satisfies ISkillLevel[];

/** Значение кнопок уровня → уровень API; пустое или неизвестное — уровень не указан. */
export const toSkillLevel = (value: string | null): ISkillLevel | null =>
  value !== null && SKILL_LEVELS.includes(value) ? (value as ISkillLevel) : null;

/**
 * Тело `PUT /me/sports/{id}` для уровня и ролей. Роли, которых нет среди вариантов шаблона
 * (шаблон поменялся после сохранения), не теряются — уходят как были.
 */
export const buildInterestUpdate = (
  levelValue: string | null,
  selectedRoleCodes: readonly string[],
  savedRoleCodes: readonly string[],
  availableRoleCodes: readonly string[],
): IUpsertSportInterest => {
  const kept = savedRoleCodes.filter((code) => !availableRoleCodes.includes(code));

  return { level: toSkillLevel(levelValue), roleCodes: [...new Set([...kept, ...selectedRoleCodes])] };
};
