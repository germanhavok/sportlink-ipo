import { formatDateTime, getBrowserTimeZone } from '@/shared/lib/event-time';

/** Ячейка сетки месяца: шесть недель с понедельника, включая хвосты соседних месяцев. */
export interface IMonthCell {
  key: string;
  date: Date;
  isInMonth: boolean;
  isToday: boolean;
}

const GRID_DAYS = 42;

export const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export const startOfMonth = (value: Date) => new Date(value.getFullYear(), value.getMonth(), 1);

export const addMonths = (value: Date, delta: number) => new Date(value.getFullYear(), value.getMonth() + delta, 1);

export const addDays = (value: Date, delta: number) =>
  new Date(value.getFullYear(), value.getMonth(), value.getDate() + delta);

/** Возвращает ключ календарной ячейки без преобразования календарной даты. */
export const toDayKey = (value: Date) =>
  `${value.getFullYear()}-${`${value.getMonth() + 1}`.padStart(2, '0')}-${`${value.getDate()}`.padStart(2, '0')}`;

export const isSameMonth = (left: Date, right: Date) =>
  left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth();

/** Видимый диапазон сетки месяца: `from` включительно, `to` — полночь после последней ячейки. */
export const getMonthGridRange = (month: Date) => {
  const first = startOfMonth(month);
  const from = addDays(first, -((first.getDay() + 6) % 7));
  return { from, to: addDays(from, GRID_DAYS) };
};

export const buildMonthGrid = (month: Date, today: Date): IMonthCell[] => {
  const { from } = getMonthGridRange(month);
  const todayKey = toDayKey(today);

  return Array.from({ length: GRID_DAYS }, (_, index) => {
    const date = addDays(from, index);
    const key = toDayKey(date);
    return { key, date, isInMonth: isSameMonth(date, month), isToday: key === todayKey };
  });
};

/** «Октябрь 2026» — с заглавной буквы, как заголовок. */
export const formatMonthLabel = (month: Date) => {
  const label = formatDateTime(new Date(Date.UTC(month.getFullYear(), month.getMonth(), 1)), {
    timeZone: 'UTC',
    options: { month: 'long', year: 'numeric' },
  }).replace(/\s*г\.$/, '');
  return label.charAt(0).toUpperCase() + label.slice(1);
};

export const formatDayLabel = (date: Date) =>
  formatDateTime(new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())), {
    timeZone: 'UTC',
    options: { day: 'numeric', month: 'long', year: 'numeric' },
  });

/** Возвращает день мероприятия в часовом поясе браузера независимо от формата встречи. */
export const toEventDayKey = (
  event: { startsAt: string; locationType?: string | null },
  timeZone = getBrowserTimeZone(),
): string =>
  formatDateTime(event.startsAt, {
    mode: 'input',
    timeZone,
  }).slice(0, 10);

/** Отбирает мероприятия видимых дней сетки в часовом поясе браузера. */
export const isEventInMonthGrid = (
  event: { startsAt: string; locationType?: string | null },
  month: Date,
  timeZone = getBrowserTimeZone(),
): boolean => {
  return isEventInPeriod(event, month, 'month', timeZone);
};

/** Возвращает границы дня или недели с понедельника в местном часовом поясе. */
export const getShortPeriodRange = (date: Date, view: 'day' | 'week') => {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const from = view === 'week' ? addDays(day, -((day.getDay() + 6) % 7)) : day;
  return { from, to: addDays(from, view === 'week' ? 7 : 1) };
};

/** Отбирает видимые дни выбранного периода в часовом поясе браузера. */
export const isEventInPeriod = (
  event: { startsAt: string; locationType?: string | null },
  date: Date,
  view: 'day' | 'week' | 'month' | 'list',
  timeZone = getBrowserTimeZone(),
): boolean => {
  const { from, to } = view === 'day' || view === 'week' ? getShortPeriodRange(date, view) : getMonthGridRange(date);
  const day = toEventDayKey(event, timeZone);
  return day >= toDayKey(from) && day < toDayKey(to);
};
