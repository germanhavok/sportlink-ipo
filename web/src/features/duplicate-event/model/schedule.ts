import type { IDuplicateEventBody } from '@/shared/api/events/api/postDuplicateEvent';
import type { components } from '@/shared/api/schema/auth-service';
import { addDays } from '@/shared/lib/datetime';
import { fromZonedInput, getEventInputTimeZone, toZonedInput } from '@/shared/lib/zoned-input';

export type IDuplicateEventSource = Pick<components['schemas']['EventDto'], 'id' | 'title' | 'startsAt' | 'endsAt'> &
  Partial<Pick<components['schemas']['EventDto'], 'locationType'>>;

/** Сдвигает начало на выбранное число недель, сохраняя календарное время в поясе пользователя. */
export const getRepeatStartsAt = (
  startsAt: string,
  weeks: number,
  locationType?: string | null,
  browserTimeZone?: string,
): string => {
  const timeZone = getEventInputTimeZone(locationType, browserTimeZone);
  const input = toZonedInput(startsAt, timeZone);
  if (!input) return '';
  const date = addDays(input.slice(0, 10), weeks * 7);
  return date ? (fromZonedInput(`${date}${input.slice(10)}`, timeZone) ?? '') : '';
};

/** Строит еженедельные даты от первого повтора, сохраняя местное время при смене UTC-смещения. */
export const getWeeklyStartsAt = (
  startsAt: string,
  count: number,
  locationType?: string | null,
  browserTimeZone?: string,
): string[] => {
  if (!Number.isInteger(count) || count < 1 || count > 12 || !Number.isFinite(Date.parse(startsAt))) return [];
  const dates = Array.from({ length: count }, (_, index) =>
    index === 0 ? startsAt : getRepeatStartsAt(startsAt, index, locationType, browserTimeZone),
  );
  return dates.every(Boolean) ? dates : [];
};

/** Переносит окончание вместе с началом, сохраняя длительность; без окончания поле не передаётся. */
export const toDuplicateEventBody = (source: IDuplicateEventSource, startsAt: string): IDuplicateEventBody => {
  if (!source.endsAt) return { startsAt };
  const duration = Date.parse(source.endsAt) - Date.parse(source.startsAt);
  return { startsAt, endsAt: new Date(Date.parse(startsAt) + duration).toISOString() };
};
