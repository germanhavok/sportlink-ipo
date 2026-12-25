import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import { addDays, getTimeSlots, nextWeekday, type IQuickDate, type ITimeSlotsOptions } from './datetime';
import { formatDateTime, getBrowserTimeZone } from './event-time';

dayjs.extend(utc);
dayjs.extend(timezone);

/** Возвращает пояс браузера для ввода времени любого мероприятия. */
export const getEventInputTimeZone = (_locationType?: string | null, browserTimeZone = getBrowserTimeZone()): string =>
  browserTimeZone;

/** Преобразует ISO в datetime-local выбранного пояса, сохраняя секунды и миллисекунды. */
export const toZonedInput = (value: string | Date | null | undefined, timeZone = getBrowserTimeZone()): string => {
  const input = formatDateTime(value, { timeZone, mode: 'input' });
  if (!input || !value) return '';
  const milliseconds = new Date(value).getMilliseconds();
  return milliseconds ? `${input}.${String(milliseconds).padStart(3, '0')}` : input;
};

/** Переводит календарное время выбранного пояса в ISO; отклоняет несуществующие даты и время перехода на летнее время. */
export const fromZonedInput = (value: string, timeZone = getBrowserTimeZone()): string | null => {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/.test(value)) return null;
  try {
    const parsed = dayjs.tz(value, timeZone);
    if (!parsed.isValid()) return null;
    const normalized = value.length === 16 ? `${value}:00` : value;
    const withMilliseconds = normalized.includes('.')
      ? normalized.replace(/\.(\d+)$/, (_, fraction: string) => `.${fraction.padEnd(3, '0')}`)
      : normalized;
    return toZonedInput(parsed.toISOString(), timeZone) === withMilliseconds.replace(/\.000$/, '')
      ? parsed.toISOString()
      : null;
  } catch {
    return null;
  }
};

/** Разбирает ISO на календарные дату и минуты выбранного пояса. */
export const getZonedDateTime = (value: string | Date | null | undefined, timeZone: string) => {
  const input = formatDateTime(value, { timeZone, mode: 'input' });
  return input ? { date: input.slice(0, 10), time: input.slice(11, 16) } : null;
};

/** Возвращает быстрые даты в поясе ввода без повторяющихся дней. */
export const getZonedQuickDates = (now: Date, timeZone: string): IQuickDate[] => {
  const today = getZonedDateTime(now, timeZone)?.date;
  if (!today) return [];
  const candidates: IQuickDate[] = [
    { key: 'today', label: 'Сегодня', date: today },
    { key: 'tomorrow', label: 'Завтра', date: addDays(today, 1)! },
    { key: 'saturday', label: 'Сб', date: nextWeekday(today, 6)! },
    { key: 'sunday', label: 'Вс', date: nextWeekday(today, 0)! },
  ];
  return candidates.filter(
    (candidate, index) => candidates.findIndex((item) => item.date === candidate.date) === index,
  );
};

/** Возвращает сетку времени выбранного пояса, исключая прошлые и несуществующие моменты. */
export const getZonedTimeSlots = ({ date, now, minNow, ...options }: ITimeSlotsOptions, timeZone: string): string[] =>
  getTimeSlots(options).filter((time) => {
    if (!date) return true;
    const iso = fromZonedInput(`${date}T${time}`, timeZone);
    return iso !== null && (!minNow || !now || Date.parse(iso) > now.getTime());
  });
