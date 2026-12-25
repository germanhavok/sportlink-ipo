import { describe, expect, it } from 'vitest';
import {
  buildMultipleChoiceValue,
  buildSingleChoiceValue,
  isOptionDisabled,
  normalizeOtherText,
  OTHER_VALUE,
  splitMultipleChoiceValue,
  splitSingleChoiceValue,
  toggleValue,
} from './choice';

const OPTIONS = ['football', 'chess', 'running'];

describe('toggleValue', () => {
  it('добавляет вариант в конец и убирает выбранный', () => {
    expect(toggleValue(['chess'], 'football')).toEqual(['chess', 'football']);
    expect(toggleValue(['chess', 'football'], 'chess')).toEqual(['football']);
  });

  it('не добавляет сверх maxSelected, но позволяет снять выбор', () => {
    const values = ['chess', 'football'];

    expect(toggleValue(values, 'running', { maxSelected: 2 })).toEqual(['chess', 'football']);
    expect(toggleValue(values, 'chess', { maxSelected: 2 })).toEqual(['football']);
    expect(toggleValue(['chess'], 'running', { maxSelected: 2 })).toEqual(['chess', 'running']);
  });
});

describe('isOptionDisabled', () => {
  it('блокирует только невыбранные варианты при достигнутом лимите', () => {
    expect(isOptionDisabled(['chess', 'football'], 'running', 2)).toBe(true);
    expect(isOptionDisabled(['chess', 'football'], 'chess', 2)).toBe(false);
    expect(isOptionDisabled(['chess'], 'running', 2)).toBe(false);
    expect(isOptionDisabled(['chess', 'football'], 'running')).toBe(false);
  });
});

describe('«Другое»', () => {
  it('нормализует текст', () => {
    expect(normalizeOtherText('  Настольный \t  теннис \n')).toBe('Настольный теннис');
    expect(normalizeOtherText('   ')).toBe('');
  });

  it('одиночный выбор: текст хранится в значении и разбирается обратно', () => {
    const value = buildSingleChoiceValue(OTHER_VALUE, '  Настольный   теннис ');

    expect(value).toBe('Настольный теннис');
    expect(splitSingleChoiceValue(value, OPTIONS)).toEqual({
      selected: OTHER_VALUE,
      otherText: 'Настольный теннис',
    });
    expect(buildSingleChoiceValue('chess', 'не важно')).toBe('chess');
    expect(splitSingleChoiceValue('chess', OPTIONS)).toEqual({ selected: 'chess', otherText: '' });
    expect(splitSingleChoiceValue(null, OPTIONS)).toEqual({ selected: null, otherText: '' });
  });

  it('одиночный выбор: пустой текст и служебное значение дают null', () => {
    expect(buildSingleChoiceValue(OTHER_VALUE, '')).toBeNull();
    expect(buildSingleChoiceValue(OTHER_VALUE, '   ')).toBeNull();
    expect(buildSingleChoiceValue(OTHER_VALUE, OTHER_VALUE)).toBeNull();
    expect(splitSingleChoiceValue('  ', OPTIONS)).toEqual({ selected: null, otherText: '' });
  });

  it('множественный выбор: текст встаёт на место OTHER_VALUE и разбирается обратно', () => {
    const value = buildMultipleChoiceValue(['chess', OTHER_VALUE, 'football'], ' Городки ');

    expect(value).toEqual(['chess', 'football', 'Городки']);
    expect(splitMultipleChoiceValue(value, OPTIONS)).toEqual({
      selected: ['chess', 'football', OTHER_VALUE],
      otherText: 'Городки',
    });
    expect(buildMultipleChoiceValue(['chess'], 'Городки')).toEqual(['chess']);
  });

  it('множественный выбор: пустой текст в значение не попадает', () => {
    expect(buildMultipleChoiceValue(['chess', OTHER_VALUE], '  ')).toEqual(['chess']);
    expect(buildMultipleChoiceValue([OTHER_VALUE], OTHER_VALUE)).toEqual([]);
    expect(splitMultipleChoiceValue(['chess', ' '], OPTIONS)).toEqual({ selected: ['chess'], otherText: '' });
    expect(splitMultipleChoiceValue(undefined, OPTIONS)).toEqual({ selected: [], otherText: '' });
  });
});
