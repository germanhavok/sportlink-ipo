import { describe, expect, it } from 'vitest';
import { getNextOnboardingStep } from './steps';

describe('getNextOnboardingStep', () => {
  it('спрашивает первый незаполненный вопрос по порядку знакомства', () => {
    expect(getNextOnboardingStep(['sports', 'times', 'radius', 'level'])).toBe('sports');
    expect(getNextOnboardingStep(['times', 'radius'])).toBe('times');
    expect(getNextOnboardingStep(['radius', 'level'])).toBe('radius');
  });

  it('уровень в знакомстве не спрашивает — только при первой записи', () => {
    expect(getNextOnboardingStep(['level'])).toBeNull();
    expect(getNextOnboardingStep([])).toBeNull();
  });

  it('перешагивает пропущенные вопросы', () => {
    expect(getNextOnboardingStep(['sports', 'times', 'radius'], ['sports'])).toBe('times');
    expect(getNextOnboardingStep(['sports', 'times', 'radius'], ['sports', 'times'])).toBe('radius');
    expect(getNextOnboardingStep(['sports', 'times', 'radius'], ['sports', 'times', 'radius'])).toBeNull();
  });
});
