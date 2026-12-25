import type { IProfile, ISportInterest } from '@/shared/api/profile/model/types';
import { describe, expect, it } from 'vitest';
import { getMatchAccuracyView } from './matchAccuracy';

const football = (level: ISportInterest['level']): ISportInterest => ({
  sport: { id: 7, name: 'Футбол' },
  level,
  roleCodes: [],
});

const view = (
  completeness: IProfile['completeness'],
  missingSteps: IProfile['missingSteps'],
  interests: ISportInterest[] = [],
) => getMatchAccuracyView({ completeness, missingSteps, interests });

describe('getMatchAccuracyView', () => {
  it('подсказывает следующий шаг по первому из missingSteps и считает оставшиеся вопросы', () => {
    expect(view(0, ['sports', 'times', 'radius', 'level'])).toMatchObject({
      title: 'Выберите любимый спорт',
      remainingText: 'Осталось 4 вопроса',
      isComplete: false,
      hint: 'Учтём ваши интересы в подборке.',
      actionLabel: 'Выбрать спорт',
      question: { step: 'sports' },
    });
    expect(view(25, ['times', 'radius', 'level'], [football(null)])).toMatchObject({
      title: 'Встречи в удобное время',
      remainingText: 'Осталось 3 вопроса',
      hint: 'Укажите расписание — учтём его в подборке.',
      actionLabel: 'Указать время',
      question: { step: 'times' },
    });
    expect(view(50, ['radius', 'level'], [football(null)])).toMatchObject({
      title: 'Встречи рядом с вами',
      hint: 'Выберите, как далеко готовы ехать.',
      actionLabel: 'Выбрать расстояние',
      question: { step: 'radius' },
    });
    expect(view(75, ['level'], [football(null)])).toMatchObject({
      title: 'Занятия по вашему уровню',
      remainingText: 'Остался 1 вопрос',
      hint: 'Укажите ваш уровень в «Футбол».',
      actionLabel: 'Указать уровень',
      question: { step: 'level', sportId: 7, sportName: 'Футбол' },
    });
  });

  it('не выдаёт заполненность профиля за процент точности подбора', () => {
    const { title, remainingText, hint } = view(50, ['radius', 'level'], [football(null)]);
    expect(`${title} ${remainingText} ${hint}`).not.toMatch(/%|Точность/);
  });

  it('заполненный профиль — итог без кнопки', () => {
    expect(view(100, [], [football('advanced')])).toMatchObject({
      title: 'Настройте подбор встреч',
      isComplete: true,
      hint: 'Профиль заполнен — подборка учитывает все ваши ответы',
      question: null,
      actionLabel: null,
    });
  });
});
