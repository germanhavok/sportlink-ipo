import type { IWeeklyTimeRange } from '@/shared/api/profile/model/types';
import { formatDateTime, getBrowserTimeZone, MOSCOW_TIME_ZONE } from './event-time';

const DAY = 1440;
const WEEK = 7 * DAY;

/** Возвращает смещение пояса в минутах на опорную дату по данным Intl. */
const offsetMinutes = (timeZone: string, referenceDate: Date): number =>
  Math.round(
    (Date.parse(`${formatDateTime(referenceDate, { timeZone, mode: 'input' })}Z`) - referenceDate.getTime()) / 60_000,
  );

/** Переводит минуты недели между поясами; разделяет интервалы на границах суток и недели. Для сезонных поясов использует смещение на опорную дату. */
const convertWeeklyRanges = (
  ranges: readonly IWeeklyTimeRange[],
  sourceZone: string,
  targetZone: string,
  referenceDate: Date,
): IWeeklyTimeRange[] => {
  const shift = offsetMinutes(targetZone, referenceDate) - offsetMinutes(sourceZone, referenceDate);
  const result: IWeeklyTimeRange[] = [];
  for (const range of ranges) {
    if (
      !Number.isInteger(range.from) ||
      !Number.isInteger(range.to) ||
      range.from < 0 ||
      range.to > WEEK ||
      range.from >= range.to
    )
      continue;
    let start = (((range.from + shift) % WEEK) + WEEK) % WEEK;
    let remaining = range.to - range.from;
    while (remaining > 0) {
      const duration = Math.min(remaining, DAY - (start % DAY));
      result.push({ from: start, to: start + duration });
      remaining -= duration;
      start = (start + duration) % WEEK;
    }
  }
  return result.sort((a, b) => a.from - b.from || a.to - b.to);
};

/** Переводит выбранные местные интервалы в московские минуты недели API. */
export const localToMoscowWeeklyRanges = (
  ranges: readonly IWeeklyTimeRange[],
  timeZone = getBrowserTimeZone(),
  referenceDate = new Date(),
): IWeeklyTimeRange[] => convertWeeklyRanges(ranges, timeZone, MOSCOW_TIME_ZONE, referenceDate);

/** Переводит московские минуты недели API в местные интервалы пользователя. */
export const moscowToLocalWeeklyRanges = (
  ranges: readonly IWeeklyTimeRange[],
  timeZone = getBrowserTimeZone(),
  referenceDate = new Date(),
): IWeeklyTimeRange[] => convertWeeklyRanges(ranges, MOSCOW_TIME_ZONE, timeZone, referenceDate);
