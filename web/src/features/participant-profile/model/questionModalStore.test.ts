import type { IProfile, ISportInterest } from '@/shared/api/profile/model/types';
import { beforeEach, describe, expect, it } from 'vitest';
import { useProfileQuestionModalStore } from './questionModalStore';

const interest = (id: number, name: string, level: ISportInterest['level']): ISportInterest => ({
  sport: { id, name },
  level,
  roleCodes: [],
});

const profile = (missingSteps: IProfile['missingSteps'], interests: ISportInterest[] = []) => ({
  missingSteps,
  interests,
});

describe('useProfileQuestionModalStore', () => {
  beforeEach(() => {
    useProfileQuestionModalStore.setState({ question: undefined, hasAnswered: false });
  });

  it('открывает следующий вопрос по свежему профилю', () => {
    useProfileQuestionModalStore.getState().open({ step: 'sports' });

    useProfileQuestionModalStore.getState().openNextQuestion(profile(['times', 'radius']));

    expect(useProfileQuestionModalStore.getState().question).toEqual({ step: 'times' });
    expect(useProfileQuestionModalStore.getState().hasAnswered).toBe(false);
  });

  it('вопросов больше нет — закрывает модалку и отмечает ответ сохранённым', () => {
    useProfileQuestionModalStore.getState().open({ step: 'radius' });

    useProfileQuestionModalStore.getState().openNextQuestion(profile([], [interest(1, 'Бег', 'beginner')]));

    expect(useProfileQuestionModalStore.getState().question).toBeUndefined();
    expect(useProfileQuestionModalStore.getState().hasAnswered).toBe(true);
  });
});
