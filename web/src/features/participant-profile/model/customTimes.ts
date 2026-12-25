import { normalizeTimeRanges } from '@/entities/profile';
import type { IWeeklyTimeRange } from '@/shared/api/profile/model/types';
import { localToMoscowWeeklyRanges, moscowToLocalWeeklyRanges } from '@/shared/lib/weekly-time';

const MINUTES_IN_DAY = 24 * 60;
const CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export const TIME_DAY_OPTIONS = [
  { value: 'daily', label: 'Каждый день', days: [0, 1, 2, 3, 4, 5, 6] },
  { value: 'weekdays', label: 'Будни', days: [0, 1, 2, 3, 4] },
  { value: 'weekend', label: 'Выходные', days: [5, 6] },
  { value: '0', label: 'Понедельник', days: [0] },
  { value: '1', label: 'Вторник', days: [1] },
  { value: '2', label: 'Среда', days: [2] },
  { value: '3', label: 'Четверг', days: [3] },
  { value: '4', label: 'Пятница', days: [4] },
  { value: '5', label: 'Суббота', days: [5] },
  { value: '6', label: 'Воскресенье', days: [6] },
];

export interface ICustomTimeRange {
  id: number;
  days: string;
  from: string;
  to: string;
}

const toMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

const toClockTime = (minutes: number): string =>
  `${String(Math.floor((minutes % MINUTES_IN_DAY) / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Возвращает ошибку интервала; окончание в 00:00 означает конец выбранного дня. */
export const getCustomTimeRangeError = (range: ICustomTimeRange): string | null => {
  if (!TIME_DAY_OPTIONS.some((option) => option.value === range.days)) return 'Выберите день недели.';
  if (!range.from || !range.to) return 'Укажите время начала и окончания.';
  if (!CLOCK_TIME.test(range.from) || !CLOCK_TIME.test(range.to)) return 'Укажите время в формате ЧЧ:ММ.';
  if ((toMinutes(range.to) || MINUTES_IN_DAY) <= toMinutes(range.from)) {
    return 'Время окончания должно быть позже начала. Для полуночи укажите 00:00.';
  }
  return null;
};

/** Преобразует московские минуты API в местные поля формы, разделяя переходы через полночь. */
export const getCustomTimeValues = (ranges: readonly IWeeklyTimeRange[], timeZone?: string): ICustomTimeRange[] => {
  const values: ICustomTimeRange[] = [];
  for (const range of normalizeTimeRanges(moscowToLocalWeeklyRanges(ranges, timeZone))) {
    for (let from = range.from; from < range.to;) {
      const day = Math.floor(from / MINUTES_IN_DAY);
      const to = Math.min(range.to, (day + 1) * MINUTES_IN_DAY);
      values.push({ id: values.length, days: String(day), from: toClockTime(from), to: toClockTime(to) });
      from = to;
    }
  }
  return values.length > 0 ? values : [{ id: 0, days: 'daily', from: '', to: '' }];
};

/** Проверяет местные интервалы формы и переводит их в московские минуты недели API. */
export const customTimesToRanges = (values: readonly ICustomTimeRange[], timeZone?: string): IWeeklyTimeRange[] => {
  if (values.length === 0) throw new Error('Добавьте хотя бы один интервал.');
  const ranges = values.flatMap((value) => {
    const error = getCustomTimeRangeError(value);
    if (error) throw new Error(error);
    const days = TIME_DAY_OPTIONS.find((option) => option.value === value.days)!.days;
    return days.map((day) => ({
      from: day * MINUTES_IN_DAY + toMinutes(value.from),
      to: day * MINUTES_IN_DAY + (toMinutes(value.to) || MINUTES_IN_DAY),
    }));
  });
  return normalizeTimeRanges(localToMoscowWeeklyRanges(ranges, timeZone));
};
