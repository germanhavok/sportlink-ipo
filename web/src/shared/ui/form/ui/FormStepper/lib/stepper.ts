export interface IStepperRange {
  min: number;
  max: number;
  step: number;
}

/** Число знаков после запятой у шага/границы — чтобы 0.1 + 0.2 не давало 0.30000000000000004. */
const decimalsOf = (value: number): number => {
  const [, fraction = ''] = String(value).split('.');
  return fraction.length;
};

/** Сколько целых шагов помещается в длину; допуск гасит ошибку дробной арифметики (0.3 / 0.1). */
const stepsIn = (length: number, step: number): number => Math.floor(length / step + 1e-9);

const roundTo = (value: number, decimals: number): number => Number(value.toFixed(decimals));

/** Приводит значение к диапазону и к сетке `min + k·step`; нечисловое значение превращается в `min`. */
export const normalizeStepperValue = (value: number, { min, max, step }: IStepperRange): number => {
  if (!Number.isFinite(value)) {
    return min;
  }
  const decimals = Math.max(decimalsOf(step), decimalsOf(min));
  const clamped = Math.min(max, Math.max(min, value));
  const snapped = min + Math.round((clamped - min) / step) * step;
  // Округление к сетке может выйти за max, если max не лежит на сетке — тогда берём последний шаг внутри диапазона.
  const lastOnGrid = min + stepsIn(max - min, step) * step;
  return roundTo(Math.min(snapped, lastOnGrid), decimals);
};

/** Следующее значение после нажатия «+» (`1`) или «−» (`-1`); пустое значение начинает с `min`. */
export const stepStepperValue = (current: number | null, direction: 1 | -1, range: IStepperRange): number => {
  if (current === null || !Number.isFinite(current)) {
    return range.min;
  }
  const decimals = Math.max(decimalsOf(range.step), decimalsOf(range.min));
  return normalizeStepperValue(roundTo(current + direction * range.step, decimals), range);
};

export const canStepDown = (current: number | null, { min }: IStepperRange): boolean =>
  current !== null && current > min;

export const canStepUp = (current: number | null, { max, min, step }: IStepperRange): boolean =>
  current === null || current + step <= min + stepsIn(max - min, step) * step + 1e-9;

/** Разбирает текст ручного ввода: «12», « 1,5 », «1 200». Всё остальное — `null`. */
export const parseStepperText = (text: string): number | null => {
  const cleaned = text.replace(/\s| /g, '').replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return null;
  }
  return Number(cleaned);
};
