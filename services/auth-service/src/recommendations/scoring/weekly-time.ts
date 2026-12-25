import {
  MINUTES_IN_WEEK,
  normalizeRanges,
} from "../../profiles/weekly-time-ranges";
import {
  DEFAULT_DURATION_MINUTES,
  MOSCOW_UTC_OFFSET_MINUTES,
} from "./scoring.constants";
import { RecEvent, WeeklyTimeRange } from "./scoring.types";
import { haversineKm } from "./geo";

const MINUTE_MS = 60_000;
const MINUTES_IN_DAY = 24 * 60;
const REASON_CLOCKS = {
  "Europe/Moscow": new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Europe/Moscow",
    weekday: "long",
    hour: "numeric",
    hourCycle: "h23",
  }),
  "Asia/Krasnoyarsk": new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Asia/Krasnoyarsk",
    weekday: "long",
    hour: "numeric",
    hourCycle: "h23",
  }),
};

/** Часть суток: утро 6–12, день 12–17, вечер 17–23. */
export type DayPeriod = "morning" | "day" | "evening" | "night";

interface MoscowTime {
  /** Пн 0 … Вс 6. */
  weekday: number;
  hours: number;
  minutes: number;
}

function moscowTime(date: Date): MoscowTime {
  const shifted = new Date(
    date.getTime() + MOSCOW_UTC_OFFSET_MINUTES * MINUTE_MS,
  );
  return {
    weekday: (shifted.getUTCDay() + 6) % 7,
    hours: shifted.getUTCHours(),
    minutes: shifted.getUTCMinutes(),
  };
}

/** Минута недели по Москве: понедельник 00:00 = 0, воскресенье 23:59 = 10079. */
export function toWeekMinutes(date: Date): number {
  const shifted = date.getTime() + MOSCOW_UTC_OFFSET_MINUTES * MINUTE_MS;
  const { weekday } = moscowTime(date);
  const sinceMidnight =
    ((shifted % (MINUTES_IN_DAY * MINUTE_MS)) + MINUTES_IN_DAY * MINUTE_MS) %
    (MINUTES_IN_DAY * MINUTE_MS);
  return weekday * MINUTES_IN_DAY + sinceMidnight / MINUTE_MS;
}

/** Окончание: `endsAt`, иначе начало + длительность из шаблона или 60 минут. */
export function eventEnd(
  event: Pick<RecEvent, "startsAt" | "endsAt" | "durationMinutes">,
): Date {
  if (event.endsAt) return event.endsAt;
  const duration = event.durationMinutes ?? DEFAULT_DURATION_MINUTES;
  return new Date(event.startsAt.getTime() + duration * MINUTE_MS);
}

/**
 * Интервал мероприятия в минутах недели по Москве (раздел 1.1 в 02). При
 * переходе через конец недели — два куска; длиннее недели — вся неделя.
 * Пустой массив — окончание не позже начала.
 */
export function eventWeekIntervals(
  event: Pick<RecEvent, "startsAt" | "endsAt" | "durationMinutes">,
): WeeklyTimeRange[] {
  const length = Math.min(
    MINUTES_IN_WEEK,
    (eventEnd(event).getTime() - event.startsAt.getTime()) / MINUTE_MS,
  );
  if (!(length > 0)) return [];
  if (length >= MINUTES_IN_WEEK) return [{ from: 0, to: MINUTES_IN_WEEK }];
  const from = toWeekMinutes(event.startsAt);
  const to = from + length;
  if (to <= MINUTES_IN_WEEK) return [{ from, to }];
  return [
    { from, to: MINUTES_IN_WEEK },
    { from: 0, to: to - MINUTES_IN_WEEK },
  ];
}

/** Сколько минут интервалов попадает в диапазоны (пересечения диапазонов не удваиваются). */
export function overlapMinutes(
  intervals: readonly WeeklyTimeRange[],
  ranges: readonly WeeklyTimeRange[],
): number {
  const normalized = normalizeRanges(ranges);
  let total = 0;
  for (const interval of intervals) {
    for (const range of normalized) {
      total += Math.max(
        0,
        Math.min(interval.to, range.to) - Math.max(interval.from, range.from),
      );
    }
  }
  return total;
}

/** Мероприятие «подходит по времени»: интервал пересекается хотя бы с одним диапазоном. */
export function overlapsWeeklyRanges(
  intervals: readonly WeeklyTimeRange[],
  ranges: readonly WeeklyTimeRange[],
): boolean {
  return overlapMinutes(intervals, ranges) > 0;
}

/** Доля минут мероприятия внутри удобных диапазонов, 0–1. */
export function timeShare(
  event: Pick<RecEvent, "startsAt" | "endsAt" | "durationMinutes">,
  ranges: readonly WeeklyTimeRange[],
): number {
  const intervals = eventWeekIntervals(event);
  const length = intervals.reduce((sum, { from, to }) => sum + to - from, 0);
  if (length === 0 || ranges.length === 0) return 0;
  return overlapMinutes(intervals, ranges) / length;
}

/** Определяет часть суток; для сравнения предпочтений по умолчанию использует Москву. */
export function dayPeriod(
  date: Date,
  timeZone: keyof typeof REASON_CLOCKS = "Europe/Moscow",
): DayPeriod {
  const hours = Number(
    REASON_CLOCKS[timeZone].formatToParts(date).find((part) => part.type === "hour")!
      .value,
  );
  if (hours >= 6 && hours < 12) return "morning";
  if (hours >= 12 && hours < 17) return "day";
  if (hours >= 17 && hours < 23) return "evening";
  return "night";
}

/** Категория времени для отказов «Не то время»: будни/выходные × часть суток. */
export function timeCategory(date: Date): string {
  const weekend = moscowTime(date).weekday >= 5;
  return `${weekend ? "weekend" : "weekday"}:${dayPeriod(date)}`;
}

const PERIOD_TEXT: Record<DayPeriod, string> = {
  morning: "утром",
  day: "днём",
  evening: "вечером",
  night: "ночью",
};

/**
 * Возвращает местный день и часть суток без часов: в пределах 75 км от Красноярска
 * использует его пояс, для Москвы и неизвестных координат — московский.
 * Предпочтения и скоринг продолжают сравниваться в московских минутах недели.
 */
export function formatTimeReason(
  date: Date,
  coordinates?: Partial<Pick<RecEvent, "latitude" | "longitude">>,
): string {
  const { latitude, longitude } = coordinates ?? {};
  const krasnoyarsk =
    typeof latitude === "number" &&
    Number.isFinite(latitude) &&
    typeof longitude === "number" &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180 &&
    haversineKm(
      { lat: latitude, lng: longitude },
      { lat: 56.0106, lng: 92.8526 },
    ) <= 75;
  const timeZone = krasnoyarsk ? "Asia/Krasnoyarsk" : "Europe/Moscow";
  const weekday = REASON_CLOCKS[timeZone]
    .formatToParts(date)
    .find((part) => part.type === "weekday")!.value;
  return `${weekday} ${PERIOD_TEXT[dayPeriod(date, timeZone)]}`;
}
