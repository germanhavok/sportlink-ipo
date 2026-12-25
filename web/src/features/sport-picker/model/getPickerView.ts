import type { IPickerSport, IPickerView } from './types';

/** Сколько популярных плиток показываем до поиска. */
export const POPULAR_SPORTS_LIMIT = 12;

const SUGGESTION_LIMIT = 5;
const CUSTOM_NAME_MIN = 2;

/** Ключ сравнения названий, как на бэкенде: пробелы, регистр и «ё». */
export const normalizeSportQuery = (name: string): string =>
  name.trim().replace(/\s+/g, ' ').toLowerCase().replace(/ё/g, 'е');

/** Название для кнопки «Указать своё»: лишние пробелы убраны, написание сохранено. */
export const cleanSportQuery = (name: string): string => name.trim().replace(/\s+/g, ' ');

const hasExactName = (sports: readonly IPickerSport[], normalized: string) =>
  sports.some((sport) => normalizeSportQuery(sport.name) === normalized);

const emptyView = (mode: IPickerView['mode']): IPickerView => ({
  mode,
  suggestions: [],
  alreadyUsed: [],
  customName: null,
});

/**
 * Решает, что показать в выборе вида спорта: плитки, список совпадений
 * или подсказки со своим вариантом. Пробелы и слишком короткое название
 * не дают кнопку «Указать своё». Точное совпадение с уже указанным вариантом
 * тоже её прячет — выбирать нужно существующую строку.
 */
export const getPickerView = (
  query: string,
  results: readonly IPickerSport[],
  suggestions: readonly IPickerSport[],
  customSports: readonly IPickerSport[] = [],
): IPickerView => {
  const cleaned = cleanSportQuery(query);
  if (cleaned === '') {
    return emptyView('tiles');
  }

  if (results.length > 0) {
    return { ...emptyView('matches'), suggestions: [], alreadyUsed: [], customName: null };
  }

  const normalized = normalizeSportQuery(cleaned);
  const alreadyUsed = customSports.filter((sport) => sport.name.trim() !== '');
  const known =
    hasExactName(suggestions, normalized) || hasExactName(alreadyUsed, normalized) || cleaned.length < CUSTOM_NAME_MIN;

  return {
    mode: 'empty',
    suggestions: suggestions.slice(0, SUGGESTION_LIMIT),
    alreadyUsed,
    customName: known ? null : cleaned,
  };
};
