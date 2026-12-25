import { describe, expect, it } from 'vitest';
import { getStepProgress, selectChoice } from './selection';

describe('selectChoice', () => {
  it('при мультивыборе добавляет вариант в конец и снимает повторным нажатием', () => {
    const picked = selectChoice([3], 7, true, { mode: 'multiple' });
    expect(picked).toEqual([3, 7]);
    expect(selectChoice(picked, 3, false, { mode: 'multiple' })).toEqual([7]);
    expect(selectChoice(picked, 7, true, { mode: 'multiple' })).toEqual([3, 7]);
  });

  it('при одиночном выборе заменяет вариант, а обязательный не даёт снять последний', () => {
    expect(selectChoice([5], 10, true, { mode: 'single' })).toEqual([10]);
    expect(selectChoice([10], 10, false, { mode: 'single' })).toEqual([]);
    expect(selectChoice([10], 10, false, { mode: 'single', isRequired: true })).toEqual([10]);
  });
});

describe('getStepProgress', () => {
  it('держит номер шага в границах и подписывает его по-русски', () => {
    expect(getStepProgress(2, 4)).toEqual({ current: 2, total: 4, text: 'Шаг 2 из 4' });
    expect(getStepProgress(0, 4).text).toBe('Шаг 1 из 4');
    expect(getStepProgress(9, 4).text).toBe('Шаг 4 из 4');
    expect(getStepProgress(1, 0).text).toBe('Шаг 1 из 1');
  });
});
