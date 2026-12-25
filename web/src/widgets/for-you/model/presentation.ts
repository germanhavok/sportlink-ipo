import { normalizeTimeRanges, presetsToRanges, rangesToPresets, TIME_PRESET_LABELS } from '@/entities/profile';
import type { IWeeklyTimeRange } from '@/shared/api/profile/model/types';
import type { IRecommendation } from '@/shared/api/recommendations/model/types';

/** Границы возраста, которые подборка принимает для проверки возрастных ограничений встреч. */
export const FOR_YOU_MIN_AGE = 17;
export const FOR_YOU_MAX_AGE = 100;

export interface IForYouAgeDraft {
  /** Возраст для запроса; `undefined` — поле пустое, возраст не учитываем. */
  age?: number;
  isValid: boolean;
}

/** Разбирает введённый возраст: пустое поле допустимо, иначе — целое число от 17 до 100. */
export const parseForYouAge = (draft: string): IForYouAgeDraft => {
  const trimmed = draft.trim();
  if (trimmed === '') return { isValid: true };
  const age = Number(trimmed);
  if (!Number.isInteger(age) || age < FOR_YOU_MIN_AGE || age > FOR_YOU_MAX_AGE) return { isValid: false };
  return { age, isValid: true };
};

const isSameRanges = (left: readonly IWeeklyTimeRange[], right: readonly IWeeklyTimeRange[]) =>
  left.length === right.length &&
  left.every((range, index) => range.from === right[index].from && range.to === right[index].to);

/**
 * Описывает удобное время профиля словами: чипы «Будни вечером» и т. п., а время вне чипов — «своё время».
 * Пустой профиль — `null`, чтобы экран сам решил, что показать.
 */
export const describePreferredTime = (ranges: readonly IWeeklyTimeRange[]): string | null => {
  const normalized = normalizeTimeRanges(ranges);
  if (normalized.length === 0) return null;
  const presets = rangesToPresets(normalized);
  if (presets.length === 0) return 'Своё время';
  const labels = presets.map((preset) => TIME_PRESET_LABELS[preset]);
  const hasCustom = !isSameRanges(normalized, presetsToRanges(presets));
  return [labels.join(', '), hasCustom ? 'своё время' : null].filter(Boolean).join(', ');
};

type IRecommendationWarning = NonNullable<IRecommendation['eligibilityWarnings']>[number];

const RECOMMENDATION_WARNING_TEXT = {
  AGE_UNCHECKED: 'У встречи есть ограничения по возрасту — проверьте их на странице встречи.',
  DISTANCE_UNCHECKED: 'Расстояние не проверено: место поиска не указано.',
  OUTSIDE_PREFERRED_RADIUS: 'Дальше вашего радиуса поиска.',
} satisfies Record<IRecommendationWarning, string>;

/** Переводит предупреждения сервера о подборе в понятные фразы; неизвестные коды пропускает. */
export const getRecommendationWarnings = (warnings: IRecommendation['eligibilityWarnings']): string[] =>
  (warnings ?? []).flatMap((warning) =>
    warning in RECOMMENDATION_WARNING_TEXT ? [RECOMMENDATION_WARNING_TEXT[warning]] : [],
  );

const distanceFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });

/** Расстояние до встречи для карточки: «2,4 км»; меньше 100 м — «рядом с вами». */
export const formatDistanceKm = (distanceKm: number): string =>
  distanceKm < 0.1 ? 'Рядом с вами' : `${distanceFormat.format(distanceKm)} км`;
