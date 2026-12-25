/** Служебное значение опции «Другое». В значение формы не попадает: вместо него хранится введённый текст. */
export const OTHER_VALUE = '__other__';

export interface IToggleValueOptions {
  /** Сколько вариантов можно выбрать; без ограничения, если не задано. */
  maxSelected?: number;
}

/** Ответ при одиночном выборе: `selected` — значение опции или `OTHER_VALUE`, `otherText` — текст «Другого». */
export interface ISingleChoiceParts {
  selected: string | null;
  otherText: string;
}

/** Ответ при множественном выборе: `selected` содержит `OTHER_VALUE`, если введён текст «Другого». */
export interface IMultipleChoiceParts {
  selected: string[];
  otherText: string;
}

/** Лимит `maxSelected` исчерпан: добавить вариант нельзя, только снять. */
export const isLimitReached = (values: readonly string[], maxSelected?: number): boolean =>
  maxSelected !== undefined && values.length >= maxSelected;

/**
 * Добавляет или убирает вариант при множественном выборе. Новый вариант встаёт в конец (порядок выбора).
 * Если лимит `maxSelected` достигнут, добавление не выполняется: возвращается исходный массив без изменений.
 */
export const toggleValue = <T extends string>(
  values: T[],
  value: T,
  { maxSelected }: IToggleValueOptions = {},
): T[] => {
  if (values.includes(value)) {
    return values.filter((item) => item !== value);
  }

  if (isLimitReached(values, maxSelected)) {
    return values;
  }

  return [...values, value];
};

/** Вариант недоступен, когда лимит выбора достигнут, а сам он не выбран: снять выбор можно всегда. */
export const isOptionDisabled = (values: readonly string[], value: string, maxSelected?: number): boolean =>
  !values.includes(value) && isLimitReached(values, maxSelected);

/** Текст «Другого» для значения формы: без пробелов по краям, подряд идущие пробелы — один. */
export const normalizeOtherText = (text: string): string => text.trim().replace(/\s+/g, ' ');

// Служебное значение, набранное вручную, в форму пропускать нельзя.
const toOtherValue = (text: string): string | null => {
  const normalized = normalizeOtherText(text);

  return normalized && normalized !== OTHER_VALUE ? normalized : null;
};

/**
 * Значение формы при одиночном выборе. Для «Другого» — нормализованный текст, пустой текст даёт `null`.
 * Поле ввода держит сырой текст у себя: после обратного разбора пробел в конце набора пропал бы.
 */
export const buildSingleChoiceValue = (selected: string | null, otherText: string): string | null =>
  selected === OTHER_VALUE ? toOtherValue(otherText) : selected;

/** Разбирает значение формы при одиночном выборе: всё, чего нет среди опций, — текст «Другого». */
export const splitSingleChoiceValue = (
  value: string | null | undefined,
  optionValues: readonly string[],
): ISingleChoiceParts => {
  if (value === null || value === undefined) {
    return { selected: null, otherText: '' };
  }

  if (optionValues.includes(value)) {
    return { selected: value, otherText: '' };
  }

  const otherText = toOtherValue(value);

  return otherText ? { selected: OTHER_VALUE, otherText } : { selected: null, otherText: '' };
};

/**
 * Значение формы при множественном выборе: выбранные опции, а вместо `OTHER_VALUE` — нормализованный текст.
 * Пустой текст в значение не попадает; открыто ли поле «Другое», компонент помнит сам.
 */
export const buildMultipleChoiceValue = (selected: readonly string[], otherText: string): string[] => {
  const values = selected.filter((item) => item !== OTHER_VALUE);
  const other = selected.includes(OTHER_VALUE) ? toOtherValue(otherText) : null;

  return other && !values.includes(other) ? [...values, other] : values;
};

/**
 * Разбирает значение формы при множественном выборе. Значения не из опций собираются в текст «Другого»
 * через запятую, а на их месте в `selected` встаёт `OTHER_VALUE`.
 */
export const splitMultipleChoiceValue = (
  value: readonly string[] | null | undefined,
  optionValues: readonly string[],
): IMultipleChoiceParts => {
  const selected: string[] = [];
  const otherParts: string[] = [];

  for (const item of value ?? []) {
    if (optionValues.includes(item)) {
      selected.push(item);
      continue;
    }

    const other = toOtherValue(item);

    if (other) {
      if (!otherParts.length) {
        selected.push(OTHER_VALUE);
      }

      otherParts.push(other);
    }
  }

  return { selected, otherText: otherParts.join(', ') };
};
