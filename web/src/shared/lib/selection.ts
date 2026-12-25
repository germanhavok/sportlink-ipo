export interface ISelectChoiceOptions {
  /** `single` — выбран не больше одного варианта, `multiple` — любое число. */
  mode: 'single' | 'multiple';
  /** Нельзя снять единственный выбранный вариант при `single` — поведение радиокнопки. */
  isRequired?: boolean;
}

/**
 * Возвращает новый набор выбранных значений после нажатия на вариант `value`.
 * В режиме `multiple` новый вариант встаёт в конец (порядок выбора), повторный выбор ничего не меняет.
 */
export const selectChoice = <T>(
  selected: readonly T[],
  value: T,
  isSelected: boolean,
  { mode, isRequired = false }: ISelectChoiceOptions,
): T[] => {
  if (mode === 'single') {
    if (isSelected) return [value];
    return isRequired && selected.includes(value) ? [...selected] : selected.filter((item) => item !== value);
  }

  if (isSelected) return selected.includes(value) ? [...selected] : [...selected, value];
  return selected.filter((item) => item !== value);
};

export interface IStepProgress {
  current: number;
  total: number;
  /** Подпись «Шаг 2 из 4». */
  text: string;
}

/** Удерживает номер шага в границах `1…total` и формирует подпись прогресса «Шаг 2 из 4». */
export const getStepProgress = (current: number, total: number): IStepProgress => {
  const safeTotal = Math.max(1, Math.floor(total));
  const safeCurrent = Math.min(safeTotal, Math.max(1, Math.floor(current)));
  return { current: safeCurrent, total: safeTotal, text: `Шаг ${safeCurrent} из ${safeTotal}` };
};
