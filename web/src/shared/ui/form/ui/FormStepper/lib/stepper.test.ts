import { describe, expect, it } from 'vitest';
import { canStepDown, canStepUp, normalizeStepperValue, parseStepperText, stepStepperValue } from './stepper';

const range = { min: 2, max: 22, step: 1 };

describe('stepStepperValue', () => {
  it('меняет значение на шаг и не выходит за границы', () => {
    expect(stepStepperValue(5, 1, range)).toBe(6);
    expect(stepStepperValue(2, -1, range)).toBe(2);
    expect(stepStepperValue(22, 1, range)).toBe(22);
  });

  it('пустое значение начинает с минимума', () => {
    expect(stepStepperValue(null, 1, range)).toBe(2);
  });

  it('не копит ошибку дробных чисел', () => {
    expect(stepStepperValue(0.2, 1, { min: 0, max: 1, step: 0.1 })).toBe(0.3);
    expect(normalizeStepperValue(0.3, { min: 0, max: 0.3, step: 0.1 })).toBe(0.3);
  });
});

describe('normalizeStepperValue', () => {
  it('прижимает к диапазону и к сетке шага', () => {
    expect(normalizeStepperValue(100, range)).toBe(22);
    expect(normalizeStepperValue(-4, range)).toBe(2);
    expect(normalizeStepperValue(47, { min: 15, max: 1440, step: 15 })).toBe(45);
  });

  it('не выходит за max, если он не лежит на сетке', () => {
    expect(normalizeStepperValue(100, { min: 0, max: 10, step: 4 })).toBe(8);
  });
});

describe('canStepUp / canStepDown', () => {
  it('блокирует кнопки на границах', () => {
    expect(canStepDown(2, range)).toBe(false);
    expect(canStepUp(22, range)).toBe(false);
    expect(canStepUp(21, range)).toBe(true);
    expect(canStepUp(8, { min: 0, max: 10, step: 4 })).toBe(false);
  });
});

describe('parseStepperText', () => {
  it('разбирает числа с запятой и пробелами', () => {
    expect(parseStepperText(' 12 ')).toBe(12);
    expect(parseStepperText('1,5')).toBe(1.5);
  });

  it('отвергает мусор', () => {
    expect(parseStepperText('')).toBeNull();
    expect(parseStepperText('abc')).toBeNull();
    expect(parseStepperText('1e3')).toBeNull();
  });
});
