import type { IProfile, ISportInterest } from '@/shared/api/profile/model/types';
import { describe, expect, it } from 'vitest';
import { getNextProfileQuestion } from './nextQuestion';

const interest = (id: number, name: string, level: ISportInterest['level']): ISportInterest => ({
  sport: { id, name },
  level,
  roleCodes: [],
});

const profile = (missingSteps: IProfile['missingSteps'], interests: ISportInterest[] = []) => ({
  missingSteps,
  interests,
});

describe('getNextProfileQuestion', () => {
  it('берёт первый незаполненный шаг по порядку сервера', () => {
    expect(getNextProfileQuestion(profile(['sports', 'times', 'radius', 'level']))).toEqual({ step: 'sports' });
    expect(getNextProfileQuestion(profile(['times', 'radius', 'level']))).toEqual({ step: 'times' });
    expect(getNextProfileQuestion(profile(['radius']))).toEqual({ step: 'radius' });
  });

  it('уровень спрашивает по первому виду спорта без уровня', () => {
    const interests = [interest(1, 'Теннис', 'beginner'), interest(2, 'Футбол', null), interest(3, 'Бег', null)];

    expect(getNextProfileQuestion(profile(['level'], interests))).toEqual({
      step: 'level',
      sportId: 2,
      sportName: 'Футбол',
    });
  });

  it('пропускает уровень, если спросить не о чем', () => {
    expect(getNextProfileQuestion(profile(['level']))).toBeNull();
    expect(getNextProfileQuestion(profile(['level', 'radius'], [interest(1, 'Бег', 'advanced')]))).toEqual({
      step: 'radius',
    });
  });

  it('профиль заполнен — вопросов нет', () => {
    expect(getNextProfileQuestion(profile([]))).toBeNull();
  });
});
