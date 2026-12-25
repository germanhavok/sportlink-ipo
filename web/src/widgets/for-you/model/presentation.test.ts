import { presetsToRanges } from '@/entities/profile';
import { describe, expect, it } from 'vitest';
import { describePreferredTime, getRecommendationWarnings, parseForYouAge } from './presentation';

describe('parseForYouAge', () => {
  it('пустое поле — возраст не учитываем', () => {
    expect(parseForYouAge('')).toEqual({ isValid: true });
    expect(parseForYouAge('  ')).toEqual({ isValid: true });
  });

  it('принимает целое число в границах 17–100 включительно', () => {
    expect(parseForYouAge('17')).toEqual({ isValid: true, age: 17 });
    expect(parseForYouAge('100')).toEqual({ isValid: true, age: 100 });
  });

  it('отклоняет дробное число и значения вне границ', () => {
    expect(parseForYouAge('16')).toEqual({ isValid: false });
    expect(parseForYouAge('101')).toEqual({ isValid: false });
    expect(parseForYouAge('30.5')).toEqual({ isValid: false });
    expect(parseForYouAge('abc')).toEqual({ isValid: false });
  });
});

describe('describePreferredTime', () => {
  it('без сохранённого времени возвращает null', () => {
    expect(describePreferredTime([])).toBeNull();
  });

  it('называет выбранные чипы словами', () => {
    expect(describePreferredTime(presetsToRanges(['weekday_evening', 'weekend_morning']))).toBe(
      'Будни вечером, Выходные утром',
    );
  });

  it('время вне чипов называет «своё время»', () => {
    const tuesdayEvening = { from: 24 * 60 + 19 * 60, to: 24 * 60 + 21 * 60 };
    expect(describePreferredTime([tuesdayEvening])).toBe('Своё время');
    expect(describePreferredTime([...presetsToRanges(['weekend_morning']), tuesdayEvening])).toBe(
      'Выходные утром, своё время',
    );
  });
});

describe('getRecommendationWarnings', () => {
  it('переводит коды сервера в понятные фразы и не падает без предупреждений', () => {
    expect(getRecommendationWarnings(undefined)).toEqual([]);
    expect(getRecommendationWarnings(['OUTSIDE_PREFERRED_RADIUS'])).toEqual(['Дальше вашего радиуса поиска.']);
  });
});
