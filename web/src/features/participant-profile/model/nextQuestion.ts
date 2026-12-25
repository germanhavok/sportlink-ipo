import type { IProfile } from '@/shared/api/profile/model/types';

/** Один вопрос профиля, который можно задать отдельно от знакомства (блок «Точность подбора»). */
export type IProfileQuestion =
  | { step: 'sports' }
  | { step: 'times' }
  | { step: 'radius' }
  /** Уровень спрашиваем по конкретному виду спорта — первому из интересов, где он не указан. */
  | { step: 'level'; sportId: number; sportName: string };

const toQuestion = (step: IProfile['missingSteps'][number], profile: Pick<IProfile, 'interests'>) => {
  if (step !== 'level') {
    return { step };
  }

  const interest = profile.interests.find((item) => item.level === null);
  // Уровень «не указан», а интересов без уровня нет (интересов нет вовсе) — спросить не о чем, вопрос пропускаем.
  return interest ? { step, sportId: interest.sport.id, sportName: interest.sport.name } : null;
};

/**
 * Следующий вопрос, который поднимет точность подбора: первый из `missingSteps` (сервер отдаёт их по порядку),
 * на который сейчас можно ответить. `null` — профиль заполнен.
 */
export const getNextProfileQuestion = (
  profile: Pick<IProfile, 'missingSteps' | 'interests'>,
): IProfileQuestion | null => {
  for (const step of profile.missingSteps) {
    const question = toQuestion(step, profile);
    if (question) {
      return question;
    }
  }

  return null;
};
