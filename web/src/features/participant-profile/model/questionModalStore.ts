import { create } from 'zustand';
import type { IProfileQuestion } from './nextQuestion';
import { getNextProfileQuestion } from './nextQuestion';

export interface IProfileQuestionModalStore {
  /** Вопрос, открытый в модалке; `undefined` — модалка закрыта. */
  question: IProfileQuestion | undefined;
  /** Последний вопрос ответили через модалку — там, откуда её открыли, показываем «Ответ сохранён». */
  hasAnswered: boolean;
  open: (question: IProfileQuestion) => void;
  close: () => void;
  markAnswered: () => void;
  /**
   * Открывает следующий вопрос по свежему профилю: ответ сохранён, профиль уже перечитан.
   * Вопросов больше нет — закрывает модалку и показывает «Ответ сохранён».
   */
  openNextQuestion: (profile: Parameters<typeof getNextProfileQuestion>[0]) => void;
}

export const useProfileQuestionModalStore = create<IProfileQuestionModalStore>((set) => ({
  question: undefined,
  hasAnswered: false,
  open: (question) => set({ question, hasAnswered: false }),
  close: () => set({ question: undefined }),
  markAnswered: () => set({ question: undefined, hasAnswered: true }),
  openNextQuestion: (profile) => {
    const question = getNextProfileQuestion(profile);
    set(question ? { question, hasAnswered: false } : { question: undefined, hasAnswered: true });
  },
}));
