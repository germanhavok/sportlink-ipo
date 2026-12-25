import { formatDateTime } from './event-time';

/** Возвращает календарную дату в часовом поясе браузера или `null` для некорректного значения. */
export const formatLongDate = (value: string | null | undefined): string | null =>
  formatDateTime(value, { mode: 'date', options: { day: 'numeric', month: 'long', year: 'numeric' } }) || null;

/** Форматирует срок действия приглашения в часовом поясе браузера. */
export const formatEventDateTime = (value: string): string => formatDateTime(value);
