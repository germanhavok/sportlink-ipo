import {
  getSearchRadiusOptions,
  isTimePreset,
  normalizeTimeRanges,
  presetsToRanges,
  rangesToPresets,
  TIME_PRESETS,
  type ITimePreset,
} from '@/entities/profile';
import {
  customTimesToRanges,
  getCustomTimeRangeError,
  TIME_DAY_OPTIONS,
  type ICustomTimeRange,
} from '@/features/participant-profile/model/customTimes';
import type { ISportInterest, IWeeklyTimeRange } from '@/shared/api/profile/model/types';
import { selectChoice } from '@/shared/lib/selection';
import { localToMoscowWeeklyRanges, moscowToLocalWeeklyRanges } from '@/shared/lib/weekly-time';

/** Ключ черновика второй версии: время хранится чипами и точными интервалами «Указать точно». */
export const FIRST_VISIT_DRAFT_KEY = 'championship:first-visit:v2';
/** Ключ первой версии: такой черновик читается, переносится в новый ключ при первом сохранении и удаляется. */
export const LEGACY_FIRST_VISIT_DRAFT_KEY = 'championship:first-visit:v1';
export const QUIZ_STEPS = ['sports', 'times', 'radius', 'level'] as const;
export type IQuizStep = (typeof QUIZ_STEPS)[number];
export type IQuizLevel = NonNullable<ISportInterest['level']>;

export interface IFirstVisitDraft {
  version: 2;
  id: string;
  ownerUserId: number | null;
  step: number;
  sportIds: number[];
  /** Выбранные чипы удобного времени. */
  timePresets: ITimePreset[];
  /** Открыт ли блок «Указать точно»: точные интервалы учитываются только пока он открыт. */
  isExactTime: boolean;
  /** Точные интервалы из блока «Указать точно». */
  timeRanges: ICustomTimeRange[];
  radiusKm: number | null;
  levels: Record<number, IQuizLevel>;
  saveRequested: boolean;
}

const createEmptyTimeRange = (): ICustomTimeRange => ({ id: 0, days: 'daily', from: '', to: '' });

/** Создаёт пустой черновик участника или гостя без точной геолокации. */
export const createFirstVisitDraft = (ownerUserId?: number): IFirstVisitDraft => ({
  version: 2,
  id: '',
  ownerUserId: ownerUserId ?? null,
  step: 0,
  sportIds: [],
  timePresets: [],
  isExactTime: false,
  timeRanges: [createEmptyTimeRange()],
  radiusKm: null,
  levels: {},
  saveRequested: false,
});

/** Возвращает гостевой черновик или черновик текущего участника, скрывая ответы другого аккаунта. */
export const resolveFirstVisitDraft = (
  draft: IFirstVisitDraft | null,
  ownerUserId?: number,
): IFirstVisitDraft | null =>
  draft && (draft.ownerUserId === null || draft.ownerUserId === ownerUserId) ? draft : null;

const isFilledTimeRange = (range: ICustomTimeRange) => range.from !== '' || range.to !== '';

/** Точные интервалы, которые человек начал заполнять; пустые строки формы ответом не считаются. */
const getFilledExactRanges = (draft: IFirstVisitDraft): ICustomTimeRange[] =>
  draft.isExactTime ? draft.timeRanges.filter(isFilledTimeRange) : [];

/** Время выбрано, если отмечен хотя бы один чип или указан точный интервал, и среди точных нет ошибочных. */
export const isTimeAnswerValid = (draft: IFirstVisitDraft): boolean => {
  const exact = getFilledExactRanges(draft);
  if (exact.some((range) => getCustomTimeRangeError(range) !== null)) return false;
  return draft.timePresets.length > 0 || exact.length > 0;
};

/**
 * Переводит местные чипы и точные интервалы ответа в московские минуты недели API.
 * Незавершённые точные интервалы пропускаются, поэтому функция безопасна и для неготового ответа.
 */
export const getDraftTimeRanges = (draft: IFirstVisitDraft, timeZone?: string): IWeeklyTimeRange[] => {
  const exact = getFilledExactRanges(draft).filter((range) => getCustomTimeRangeError(range) === null);
  return normalizeTimeRanges([
    ...localToMoscowWeeklyRanges(presetsToRanges(draft.timePresets), timeZone),
    ...(exact.length > 0 ? customTimesToRanges(exact, timeZone) : []),
  ]);
};

/** Отмечает или снимает чип времени; порядок чипов в черновике совпадает с порядком на экране. */
export const toggleTimePreset = (draft: IFirstVisitDraft, preset: ITimePreset, isSelected: boolean) => {
  const selected = selectChoice(draft.timePresets, preset, isSelected, { mode: 'multiple' });
  return { ...draft, timePresets: TIME_PRESETS.filter((item) => selected.includes(item)) };
};

/** Отмечает или снимает вид спорта; у снятого вида забывается и выбранный для него уровень. */
export const toggleSport = (draft: IFirstVisitDraft, sportId: number, isSelected: boolean): IFirstVisitDraft => {
  const sportIds = selectChoice(draft.sportIds, sportId, isSelected, { mode: 'multiple' });
  if (isSelected) return { ...draft, sportIds };
  const levels = { ...draft.levels };
  delete levels[sportId];
  return { ...draft, sportIds, levels };
};

/** Проверяет заполненность ответа, сохраняя минутную точность удобного времени. */
export const isQuizAnswerValid = (draft: IFirstVisitDraft, step: IQuizStep): boolean => {
  if (step === 'sports') return draft.sportIds.length > 0;
  if (step === 'level')
    return draft.sportIds.length > 0 && draft.sportIds.every((id) => isSkillLevel(draft.levels[id]));
  if (step === 'radius') return draft.radiusKm !== null && getSearchRadiusOptions().includes(draft.radiusKm);
  return isTimeAnswerValid(draft);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isSkillLevel = (value: unknown): value is IQuizLevel =>
  value === 'beginner' || value === 'intermediate' || value === 'advanced';

const isStoredTimeRange = (range: unknown): range is ICustomTimeRange =>
  isRecord(range) &&
  Number.isSafeInteger(range.id) &&
  Number(range.id) >= 0 &&
  typeof range.days === 'string' &&
  TIME_DAY_OPTIONS.some((option) => option.value === range.days) &&
  typeof range.from === 'string' &&
  /^(?:[0-2]\d:[0-5]\d)?$/.test(range.from) &&
  typeof range.to === 'string' &&
  /^(?:[0-2]\d:[0-5]\d)?$/.test(range.to);

const isSameRanges = (left: readonly IWeeklyTimeRange[], right: readonly IWeeklyTimeRange[]) =>
  left.length === right.length &&
  left.every((range, index) => range.from === right[index].from && range.to === right[index].to);

type IDraftTime = Pick<IFirstVisitDraft, 'timePresets' | 'isExactTime' | 'timeRanges'>;

/**
 * Переносит время из черновика первой версии, где были только точные интервалы.
 * Интервалы, которые в точности совпадают с набором чипов, становятся чипами; остальные открываются в «Указать точно».
 */
const migrateLegacyTime = (ranges: ICustomTimeRange[]): IDraftTime => {
  const filled = ranges.filter(isFilledTimeRange);
  if (filled.length === 0) return { timePresets: [], isExactTime: false, timeRanges: [createEmptyTimeRange()] };
  if (filled.every((range) => getCustomTimeRangeError(range) === null)) {
    const weekly = normalizeTimeRanges(moscowToLocalWeeklyRanges(customTimesToRanges(filled)));
    const presets = rangesToPresets(weekly);
    if (presets.length > 0 && isSameRanges(presetsToRanges(presets), weekly))
      return { timePresets: presets, isExactTime: false, timeRanges: [createEmptyTimeRange()] };
  }
  return { timePresets: [], isExactTime: true, timeRanges: ranges };
};

/** Читает время черновика второй версии; `null` — данные повреждены. */
const parseDraftTime = (value: Record<string, unknown>, ranges: ICustomTimeRange[]): IDraftTime | null => {
  const presets = value.timePresets;
  if (
    !Array.isArray(presets) ||
    presets.length > TIME_PRESETS.length ||
    !presets.every((preset) => typeof preset === 'string' && isTimePreset(preset)) ||
    typeof value.isExactTime !== 'boolean'
  )
    return null;
  return {
    timePresets: TIME_PRESETS.filter((preset) => presets.includes(preset)),
    isExactTime: value.isExactTime,
    timeRanges: ranges.length > 0 ? ranges : [createEmptyTimeRange()],
  };
};

/**
 * Проверяет черновик и отключает автоматическое сохранение старых данных без владельца или уровня.
 * Черновик первой версии читается без падения: точные интервалы переносятся в «Указать точно» или в чипы.
 */
export const parseFirstVisitDraft = (raw: string | null): IFirstVisitDraft | null => {
  if (!raw || raw.length > 30_000) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (
      !isRecord(value) ||
      (value.version !== 1 && value.version !== 2) ||
      typeof value.id !== 'string' ||
      !/^[\w-]{1,80}$/.test(value.id) ||
      (value.ownerUserId !== undefined &&
        value.ownerUserId !== null &&
        (!Number.isSafeInteger(value.ownerUserId) || Number(value.ownerUserId) <= 0)) ||
      !Number.isInteger(value.step) ||
      Number(value.step) < 0 ||
      Number(value.step) > QUIZ_STEPS.length ||
      typeof value.saveRequested !== 'boolean' ||
      !Array.isArray(value.sportIds) ||
      value.sportIds.length > 200 ||
      !value.sportIds.every((id) => Number.isSafeInteger(id) && id > 0) ||
      !Array.isArray(value.timeRanges) ||
      value.timeRanges.length > 32 ||
      !value.timeRanges.every(isStoredTimeRange) ||
      (value.radiusKm !== null &&
        (typeof value.radiusKm !== 'number' || !getSearchRadiusOptions().includes(value.radiusKm)))
    )
      return null;
    if (
      value.levels !== undefined &&
      (!isRecord(value.levels) ||
        Object.entries(value.levels).some(([id, level]) => !/^[1-9]\d*$/.test(id) || !isSkillLevel(level)))
    )
      return null;
    const ranges = value.timeRanges as ICustomTimeRange[];
    const time = value.version === 1 ? migrateLegacyTime(ranges) : parseDraftTime(value, ranges);
    if (!time) return null;
    const draft: IFirstVisitDraft = {
      version: 2,
      id: value.id,
      ownerUserId: (value.ownerUserId as number | null | undefined) ?? null,
      step: Number(value.step),
      sportIds: value.sportIds as number[],
      ...time,
      radiusKm: value.radiusKm as number | null,
      levels: (value.levels as Record<number, IQuizLevel> | undefined) ?? {},
      saveRequested: value.ownerUserId === undefined || value.levels === undefined ? false : value.saveRequested,
    };
    if (draft.saveRequested && !QUIZ_STEPS.every((step) => isQuizAnswerValid(draft, step))) return null;
    return draft;
  } catch {
    return null;
  }
};
