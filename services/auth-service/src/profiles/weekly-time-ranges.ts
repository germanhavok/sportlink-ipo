import { ValueTransformer } from "typeorm";

/** Понедельник 00:00 = 0, воскресенье 24:00 = 10080 (по Москве). */
export const MINUTES_IN_WEEK = 7 * 24 * 60;
export const MAX_TIME_RANGES = 30;

/** Полуоткрытый диапазон `[from, to)` в минутах недели. */
export interface WeeklyTimeRange {
  from: number;
  to: number;
}

/**
 * Проверяет диапазоны удобного времени: целые `0 ≤ from < to ≤ 10080`,
 * не больше `MAX_TIME_RANGES`.
 *
 * @returns сообщения об ошибках в формате `details` (пустой массив — всё верно)
 */
export function validateRanges(
  ranges: readonly WeeklyTimeRange[],
  field = "preferredTimeRanges",
): string[] {
  const errors: string[] = [];
  if (ranges.length > MAX_TIME_RANGES) {
    errors.push(
      `${field}: должно быть не больше ${MAX_TIME_RANGES} диапазонов`,
    );
  }
  ranges.forEach((range, index) => {
    const path = `${field}.${index}`;
    if (!Number.isInteger(range.from) || !Number.isInteger(range.to)) {
      errors.push(`${path}: границы должны быть целыми числами`);
    } else if (range.from < 0 || range.to > MINUTES_IN_WEEK) {
      errors.push(
        `${path}: диапазон должен лежать в пределах недели (0..${MINUTES_IN_WEEK})`,
      );
    } else if (range.from >= range.to) {
      errors.push(`${path}: начало должно быть раньше конца`);
    }
  });
  return errors;
}

/**
 * Приводит диапазоны к каноническому виду, как `int4multirange` в
 * PostgreSQL: сортирует по началу и склеивает пересекающиеся и соседние
 * (`[0,10)` и `[10,20)` → `[0,20)`). Ожидает уже проверенные диапазоны.
 */
export function normalizeRanges(
  ranges: readonly WeeklyTimeRange[],
): WeeklyTimeRange[] {
  const sorted = [...ranges]
    .map(({ from, to }) => ({ from, to }))
    .sort((a, b) => a.from - b.from || a.to - b.to);
  const result: WeeklyTimeRange[] = [];
  for (const range of sorted) {
    const last = result.at(-1);
    if (last && range.from <= last.to) {
      last.to = Math.max(last.to, range.to);
    } else {
      result.push(range);
    }
  }
  return result;
}

/** Литерал `int4multirange`: `{[360,720),[7560,7920)}`, пустой — `{}`. */
export function formatMultirange(ranges: readonly WeeklyTimeRange[]): string {
  return `{${ranges.map(({ from, to }) => `[${from},${to})`).join(",")}}`;
}

const RANGE_PATTERN = /([[(])\s*(-?\d*)\s*,\s*(-?\d*)\s*([\])])/g;

/**
 * Разбирает текстовое представление `int4multirange`. Для целочисленных
 * диапазонов PostgreSQL всегда отдаёт канонический вид `[a,b)`, но
 * включающие и исключающие границы обрабатываются в общем случае.
 *
 * @throws Error, если у диапазона нет одной из границ
 */
export function parseMultirange(value: string): WeeklyTimeRange[] {
  const ranges: WeeklyTimeRange[] = [];
  for (const match of value.matchAll(RANGE_PATTERN)) {
    const [, open, lower, upper, close] = match;
    if (lower === "" || upper === "") {
      throw new Error(`Неограниченный диапазон в int4multirange: ${value}`);
    }
    ranges.push({
      from: Number(lower) + (open === "(" ? 1 : 0),
      to: Number(upper) + (close === "]" ? 1 : 0),
    });
  }
  return ranges;
}

/**
 * Transformer колонки `int4multirange` ↔ массив `{from, to}`.
 */
export const weeklyTimeRangesTransformer: ValueTransformer = {
  to: (value: WeeklyTimeRange[] | null | undefined) =>
    value === undefined || value === null ? value : formatMultirange(value),
  from: (value: string | null) =>
    value === null ? [] : parseMultirange(value),
};
