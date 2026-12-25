import type { IWeeklyTimeRange } from '@/shared/api/profile/model/types';

/**
 * Пресеты описывают местные минуты недели (пн 00:00 = 0, вс 24:00 = 10080, интервалы `[from, to)`),
 * а в интерфейсе — пятью чипами. Таблица чипов — раздел 1.1 контракта (docs/plan/02-domain-and-api.md).
 */
export const MINUTES_IN_WEEK = 7 * 24 * 60;

const DAY = 24 * 60;
const MONDAY = 0;
const FRIDAY = 4;
const SATURDAY = 5;
const SUNDAY = 6;

/** Части дня в минутах от полуночи: утро 6–12, день 12–17, вечер 17–23. */
const MORNING = { from: 6 * 60, to: 12 * 60 };
const AFTERNOON = { from: 12 * 60, to: 17 * 60 };
const EVENING = { from: 17 * 60, to: 23 * 60 };

const inDays = (firstDay: number, lastDay: number, part: IWeeklyTimeRange): IWeeklyTimeRange[] =>
  Array.from({ length: lastDay - firstDay + 1 }, (_, index) => {
    const dayStart = (firstDay + index) * DAY;
    return { from: dayStart + part.from, to: dayStart + part.to };
  });

export const TIME_PRESETS = [
  'weekday_morning',
  'weekday_evening',
  'weekend_morning',
  'weekend_afternoon',
  'weekend_evening',
] as const;

export type ITimePreset = (typeof TIME_PRESETS)[number];

export const TIME_PRESET_LABELS = {
  weekday_morning: 'Будни утром',
  weekday_evening: 'Будни вечером',
  weekend_morning: 'Выходные утром',
  weekend_afternoon: 'Выходные днём',
  weekend_evening: 'Выходные вечером',
} satisfies Record<ITimePreset, string>;

export const TIME_PRESET_HINTS = {
  weekday_morning: 'пн–пт, 6:00–12:00',
  weekday_evening: 'пн–пт, 17:00–23:00',
  weekend_morning: 'сб и вс, 6:00–12:00',
  weekend_afternoon: 'сб и вс, 12:00–17:00',
  weekend_evening: 'сб и вс, 17:00–23:00',
} satisfies Record<ITimePreset, string>;

export const TIME_PRESET_RANGES = {
  weekday_morning: inDays(MONDAY, FRIDAY, MORNING),
  weekday_evening: inDays(MONDAY, FRIDAY, EVENING),
  weekend_morning: inDays(SATURDAY, SUNDAY, MORNING),
  weekend_afternoon: inDays(SATURDAY, SUNDAY, AFTERNOON),
  weekend_evening: inDays(SATURDAY, SUNDAY, EVENING),
} satisfies Record<ITimePreset, IWeeklyTimeRange[]>;

export const isTimePreset = (value: string): value is ITimePreset =>
  (TIME_PRESETS as readonly string[]).includes(value);

/** Сортирует и склеивает пересекающиеся и соседние диапазоны — так же, как сервер хранит их у себя. */
export const normalizeTimeRanges = (ranges: readonly IWeeklyTimeRange[]): IWeeklyTimeRange[] => {
  const sorted = [...ranges].filter((range) => range.from < range.to).sort((a, b) => a.from - b.from || a.to - b.to);
  const merged: IWeeklyTimeRange[] = [];

  for (const range of sorted) {
    const last = merged.at(-1);
    if (last && range.from <= last.to) {
      last.to = Math.max(last.to, range.to);
    } else {
      merged.push({ from: range.from, to: range.to });
    }
  }

  return merged;
};

const isCovered = (part: IWeeklyTimeRange, ranges: readonly IWeeklyTimeRange[]) =>
  ranges.some((range) => range.from <= part.from && part.to <= range.to);

/** Диапазоны минут недели для выбранных чипов, в каноническом виде; порядок чипов не важен. */
export const presetsToRanges = (presets: readonly ITimePreset[]): IWeeklyTimeRange[] =>
  normalizeTimeRanges(presets.flatMap((preset) => TIME_PRESET_RANGES[preset]));

/**
 * Чипы, выбранные в профиле: чип выбран, если все его диапазоны целиком лежат внутри сохранённых.
 * Сервер склеивает соседние диапазоны («выходные утром» + «днём» = сб 6–17), поэтому сравнение — по вложенности.
 */
export const rangesToPresets = (ranges: readonly IWeeklyTimeRange[]): ITimePreset[] => {
  const normalized = normalizeTimeRanges(ranges);

  return TIME_PRESETS.filter((preset) => TIME_PRESET_RANGES[preset].every((part) => isCovered(part, normalized)));
};

/** Части `range`, не покрытые ни одним из `cut` (оба набора нормализованы). */
const subtractRanges = (ranges: readonly IWeeklyTimeRange[], cut: readonly IWeeklyTimeRange[]): IWeeklyTimeRange[] =>
  ranges.flatMap((range) => {
    const rest: IWeeklyTimeRange[] = [];
    let from = range.from;

    for (const piece of cut) {
      if (piece.to <= from || piece.from >= range.to) {
        continue;
      }
      if (piece.from > from) {
        rest.push({ from, to: piece.from });
      }
      from = Math.max(from, piece.to);
    }
    if (from < range.to) {
      rest.push({ from, to: range.to });
    }

    return rest;
  });

/**
 * Заменяет полностью распознанные пресеты новым выбором. Частичные точные интервалы сохраняются,
 * поэтому переключение между пресетами и точным вводом не удаляет предпочтения пользователя.
 */
export const applyTimePresets = (
  current: readonly IWeeklyTimeRange[],
  presets: readonly ITimePreset[],
): IWeeklyTimeRange[] => {
  const outsidePresets = subtractRanges(normalizeTimeRanges(current), presetsToRanges(rangesToPresets(current)));

  return normalizeTimeRanges([...outsidePresets, ...presetsToRanges(presets)]);
};
