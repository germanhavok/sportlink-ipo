import { getNextProfileQuestion, type IProfileQuestion } from '@/features/participant-profile/model/nextQuestion';
import type { IProfile } from '@/shared/api/profile/model/types';
import { pluralRu } from '@/shared/lib/plural';

export interface IMatchAccuracyView {
  /** Заголовок блока. Процента нет: заполненность профиля — не точность подбора (§9 спецификации). */
  title: string;
  /** Сколько вопросов профиля осталось — по `missingSteps` с сервера. */
  remainingText: string;
  isComplete: boolean;
  /** Почему стоит ответить — или итог, если отвечать не на что. */
  hint: string;
  /** Вопрос, который откроет кнопка; `null` — кнопки нет. */
  question: IProfileQuestion | null;
  actionLabel: string | null;
}

const TITLE = 'Настройте подбор встреч';

const NEXT_STEP_TEXT = {
  sports: {
    title: 'Выберите любимый спорт',
    hint: 'Учтём ваши интересы в подборке.',
    action: 'Выбрать спорт',
  },
  times: {
    title: 'Встречи в удобное время',
    hint: 'Укажите расписание — учтём его в подборке.',
    action: 'Указать время',
  },
  radius: { title: 'Встречи рядом с вами', hint: 'Выберите, как далеко готовы ехать.', action: 'Выбрать расстояние' },
  level: { title: 'Занятия по вашему уровню', hint: 'Укажите ваш уровень.', action: 'Указать уровень' },
} satisfies Record<IProfileQuestion['step'], { title: string; hint: string; action: string }>;

const getHint = (question: IProfileQuestion) =>
  question.step === 'level' ? `Укажите ваш уровень в «${question.sportName}».` : NEXT_STEP_TEXT[question.step].hint;

const getRemainingText = (count: number) =>
  `${pluralRu(count, ['Остался', 'Осталось', 'Осталось'])} ${count} ${pluralRu(count, ['вопрос', 'вопроса', 'вопросов'])}`;

/** Предлагает следующий доступный вопрос профиля для настройки подборки и сообщает число оставшихся вопросов. */
export const getMatchAccuracyView = (
  profile: Pick<IProfile, 'completeness' | 'missingSteps' | 'interests'>,
): IMatchAccuracyView => {
  const isFilled = profile.completeness === 100;
  const question = isFilled ? null : getNextProfileQuestion(profile);
  const remainingText = getRemainingText(profile.missingSteps.length);

  if (!question) {
    return {
      title: TITLE,
      remainingText,
      isComplete: isFilled,
      hint: isFilled
        ? 'Профиль заполнен — подборка учитывает все ваши ответы'
        : 'Ответьте на вопросы в «Моём профиле» — подборка станет точнее',
      question: null,
      actionLabel: null,
    };
  }

  return {
    title: NEXT_STEP_TEXT[question.step].title,
    remainingText,
    isComplete: false,
    hint: getHint(question),
    question,
    actionLabel: NEXT_STEP_TEXT[question.step].action,
  };
};
