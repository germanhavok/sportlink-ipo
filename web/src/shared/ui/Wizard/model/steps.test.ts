import { describe, expect, it } from 'vitest';
import { canGoNext, canSkipStep, getNextStepId, getPrevStepId, getStepPosition, resolveCurrentStepId } from './steps';
import type { IWizardStepState } from './types';

const steps: IWizardStepState[] = [
  { id: 'sport' },
  { id: 'teams', isHidden: true },
  { id: 'place' },
  { id: 'extras', isOptional: true },
  { id: 'publish' },
];

describe('переходы между шагами', () => {
  it('идёт вперёд и назад, перешагивая неприменимые шаги', () => {
    expect(getNextStepId(steps, 'sport')).toBe('place');
    expect(getPrevStepId(steps, 'place')).toBe('sport');
    expect(getNextStepId(steps, 'place')).toBe('extras');
  });

  it('не выходит за границы мастера', () => {
    expect(getPrevStepId(steps, 'sport')).toBeNull();
    expect(getNextStepId(steps, 'publish')).toBeNull();
  });

  it('считает «Шаг N из M» только по видимым шагам', () => {
    expect(getStepPosition(steps, 'place')).toEqual({ index: 1, number: 2, total: 4, isFirst: false, isLast: false });
    expect(getStepPosition(steps, 'publish')).toMatchObject({ number: 4, isLast: true });
    expect(getStepPosition(steps, 'teams')).toBeNull();
  });
});

describe('resolveCurrentStepId', () => {
  it('остаётся на видимом шаге и начинает с первого, если шаг не задан', () => {
    expect(resolveCurrentStepId(steps, 'place')).toBe('place');
    expect(resolveCurrentStepId(steps, undefined)).toBe('sport');
    expect(resolveCurrentStepId(steps, 'unknown')).toBe('sport');
  });

  it('если текущий шаг скрылся, переходит на соседний видимый', () => {
    expect(resolveCurrentStepId(steps, 'teams')).toBe('place');
    expect(resolveCurrentStepId([{ id: 'a' }, { id: 'b', isHidden: true }], 'b')).toBe('a');
  });

  it('без видимых шагов возвращает null', () => {
    expect(resolveCurrentStepId([{ id: 'a', isHidden: true }], 'a')).toBeNull();
  });
});

describe('блокировка и пропуск', () => {
  it('«Далее» недоступна, пока шаг не заполнен или идёт отправка', () => {
    expect(canGoNext({ isStepValid: false })).toBe(false);
    expect(canGoNext({ isStepValid: true, isBusy: true })).toBe(false);
    expect(canGoNext({ isStepValid: true })).toBe(true);
  });

  it('пропустить можно только необязательный шаг, после которого есть следующий', () => {
    expect(canSkipStep(steps, 'extras')).toBe(true);
    expect(canSkipStep(steps, 'place')).toBe(false);
    expect(canSkipStep([{ id: 'a' }, { id: 'b', isOptional: true }], 'b')).toBe(false);
  });
});
