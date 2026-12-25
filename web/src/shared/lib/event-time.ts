export const MOSCOW_TIME_ZONE = 'Europe/Moscow';

/** Возвращает часовой пояс браузера для показа и ввода времени. */
export const getBrowserTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

export interface IFormatDateTimeOptions {
  timeZone?: string;
  mode?: 'dateTime' | 'date' | 'time' | 'input' | 'event';
  locationType?: string | null;
  options?: Intl.DateTimeFormatOptions;
}

/** Форматирует момент времени в часовом поясе пользователя через Intl. */
export const formatDateTime = (
  value: string | Date | null | undefined,
  { timeZone = getBrowserTimeZone(), mode = 'dateTime', options }: IFormatDateTimeOptions = {},
): string => {
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const zone = timeZone;
  if (mode === 'input') {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? '';
    return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}:${part('second')}`;
  }
  const text = new Intl.DateTimeFormat(
    'ru-RU',
    options
      ? { ...options, timeZone: zone }
      : {
          timeZone: zone,
          ...(mode === 'time' ? {} : ({ day: 'numeric', month: 'long', year: 'numeric' } as const)),
          ...(mode === 'date' ? {} : ({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const)),
        },
  ).format(date);
  return text;
};
