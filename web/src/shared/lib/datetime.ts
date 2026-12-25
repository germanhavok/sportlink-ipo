import { formatDateTime, MOSCOW_TIME_ZONE } from './event-time';

export const MOSCOW_OFFSET_LABEL = '+03:00';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const ISO_PATTERN = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

const pad = (value: number): string => String(value).padStart(2, '0');

export interface IMoscowDateTime {
  /** Календарная дата по Москве, `YYYY-MM-DD`. */
  date: string;
  /** Время по Москве, `HH:mm`. */
  time: string;
}

/** Календарная дата `YYYY-MM-DD` в миллисекундах UTC-полуночи или `null` для некорректной даты. */
const dateToUtcMs = (date: string): number | null => {
  const match = DATE_PATTERN.exec(date);
  if (!match) {
    return null;
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  // Date.UTC молча переносит 31 февраля на март — отсекаем такие значения.
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null;
  }
  return ms;
};

const utcMsToDate = (ms: number): string => {
  const date = new Date(ms);
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
};

/** Время `HH:mm` в минутах от полуночи или `null` для некорректного значения. */
export const timeToMinutes = (time: string): number | null => {
  const match = TIME_PATTERN.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

export const minutesToTime = (minutes: number): string => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/** Момент времени (`Date` или ISO-строка) в виде даты и времени по Москве; `null`, если момент не разобрать. */
export const toMoscowDateTime = (value: Date | string): IMoscowDateTime | null => {
  const instant = typeof value === 'string' ? parseIsoInstant(value) : value.getTime();
  if (instant === null || Number.isNaN(instant)) {
    return null;
  }
  const local = formatDateTime(new Date(instant), { timeZone: MOSCOW_TIME_ZONE, mode: 'input' });
  return {
    date: local.slice(0, 10),
    time: local.slice(11, 16),
  };
};

/** Разбирает ISO-строку со смещением (`Z` или `±HH:mm`) в миллисекунды; строка без смещения — `null`. */
const parseIsoInstant = (value: string): number | null => {
  const match = ISO_PATTERN.exec(value);
  if (!match) {
    return null;
  }
  const dateMs = dateToUtcMs(match[1]);
  const minutes = timeToMinutes(match[2]);
  if (dateMs === null || minutes === null) {
    return null;
  }
  const instant = Date.parse(value);
  return Number.isFinite(instant) ? instant : null;
};

/** Дата и время по Москве → ISO-строка с `+03:00`; `null`, если дата или время некорректны. */
export const toMoscowIso = (date: string, time: string): string | null => {
  if (dateToUtcMs(date) === null || timeToMinutes(time) === null) {
    return null;
  }
  return `${date}T${time}:00${MOSCOW_OFFSET_LABEL}`;
};

/** Разбирает ISO-значение формы на дату и время по Москве; ISO с другим смещением пересчитывается. */
export const parseMoscowIso = (value: string | null | undefined): IMoscowDateTime | null =>
  value ? toMoscowDateTime(value) : null;

/** Сегодняшняя дата по Москве, `YYYY-MM-DD`. */
export const getMoscowToday = (now: Date): string => toMoscowDateTime(now)?.date ?? '';

/** Сдвигает календарную дату на `days` суток (можно отрицательное); для некорректной даты — `null`. */
export const addDays = (date: string, days: number): string | null => {
  const ms = dateToUtcMs(date);
  return ms === null ? null : utcMsToDate(ms + days * DAY_MS);
};

/** День недели даты: 0 — воскресенье … 6 — суббота; `null` для некорректной даты. */
export const getWeekday = (date: string): number | null => {
  const ms = dateToUtcMs(date);
  return ms === null ? null : new Date(ms).getUTCDay();
};

/** Ближайшая дата с нужным днём недели, считая от `from` включительно. */
export const nextWeekday = (from: string, weekday: number): string | null => {
  const current = getWeekday(from);
  return current === null ? null : addDays(from, (weekday - current + 7) % 7);
};

export interface IQuickDate {
  key: 'today' | 'tomorrow' | 'saturday' | 'sunday';
  label: string;
  /** `YYYY-MM-DD` по Москве. */
  date: string;
}

/**
 * Быстрые кнопки даты: «Сегодня», «Завтра», «Сб», «Вс». Субботу и воскресенье берём ближайшие, считая с сегодня;
 * кнопка, дата которой уже есть у предыдущей, не показывается — иначе две кнопки ведут в один день.
 */
export const getQuickDates = (now: Date): IQuickDate[] => {
  const today = getMoscowToday(now);
  const tomorrow = addDays(today, 1);
  const saturday = nextWeekday(today, 6);
  const sunday = nextWeekday(today, 0);
  if (!tomorrow || !saturday || !sunday) {
    return [];
  }

  const candidates: IQuickDate[] = [
    { key: 'today', label: 'Сегодня', date: today },
    { key: 'tomorrow', label: 'Завтра', date: tomorrow },
    { key: 'saturday', label: 'Сб', date: saturday },
    { key: 'sunday', label: 'Вс', date: sunday },
  ];
  const seen = new Set<string>();
  return candidates.filter((candidate) => {
    if (seen.has(candidate.date)) {
      return false;
    }
    seen.add(candidate.date);
    return true;
  });
};

/** Дата ровно через неделю («через неделю» от `from`). */
export const inOneWeek = (from: string): string | null => addDays(from, 7);

export const TIME_STEP_MINUTES = 15;

export interface ITimeSlotsOptions {
  /** Шаг сетки в минутах; по умолчанию 15. */
  step?: number;
  /** Выбранная дата `YYYY-MM-DD` по Москве; нужна, чтобы отсечь прошедшее время сегодняшнего дня. */
  date?: string | null;
  /** Текущий момент. */
  now?: Date;
  /** Не предлагать время, которое уже прошло. */
  minNow?: boolean;
}

/** Список времени `HH:mm` с заданным шагом; при `minNow` на сегодняшнюю дату остаётся только время после «сейчас». */
export const getTimeSlots = ({ step = TIME_STEP_MINUTES, date, now, minNow }: ITimeSlotsOptions = {}): string[] => {
  const safeStep = Number.isInteger(step) && step > 0 && step <= 24 * 60 ? step : TIME_STEP_MINUTES;
  let lastPast = -1;
  if (minNow && date && now) {
    const current = toMoscowDateTime(now);
    if (current && date < current.date) {
      return [];
    }
    if (current && date === current.date) {
      lastPast = timeToMinutes(current.time) ?? -1;
    }
  }

  const slots: string[] = [];
  for (let minutes = 0; minutes < 24 * 60; minutes += safeStep) {
    if (minutes > lastPast) {
      slots.push(minutesToTime(minutes));
    }
  }
  return slots;
};

/** Ближайшее время сетки не раньше `time`: 10:07 → 10:15. `null`, если до конца суток слотов нет. */
export const roundUpToStep = (time: string, step = TIME_STEP_MINUTES): string | null => {
  const minutes = timeToMinutes(time);
  if (minutes === null || step <= 0) {
    return null;
  }
  const rounded = Math.ceil(minutes / step) * step;
  return rounded >= 24 * 60 ? null : minutesToTime(rounded);
};

/** Значение уже в прошлом относительно `now`; ISO без смещения или нечитаемое значение прошлым не считается. */
export const isInPast = (iso: string, now: Date): boolean => {
  const instant = parseIsoInstant(iso);
  return instant !== null && instant < now.getTime();
};

/** Календарная дата `YYYY-MM-DD` в виде «суббота, 25 октября». */
export const formatDateRu = (date: string): string | null => {
  const ms = dateToUtcMs(date);
  if (ms === null) {
    return null;
  }
  return formatDateTime(new Date(ms), { timeZone: 'UTC', options: { weekday: 'long', day: 'numeric', month: 'long' } });
};

/** ISO-значение формы в виде «суббота, 25 октября, 10:00» по Москве; `null` для нечитаемого значения. */
export const formatDateTimeRu = (value: string | null | undefined): string | null => {
  const parts = parseMoscowIso(value);
  if (!parts) {
    return null;
  }
  const date = formatDateRu(parts.date);
  return date ? `${date}, ${parts.time}` : null;
};

/** Название месяца и год для заголовка: «октябрь 2026». */
export const formatMonthRu = (year: number, month: number): string =>
  formatDateTime(new Date(Date.UTC(year, month - 1, 1)), {
    timeZone: 'UTC',
    options: { month: 'long', year: 'numeric' },
  }).replace(/\s*г\.$/, '');
