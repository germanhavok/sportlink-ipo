import { create } from 'zustand';

/** Вопрос по одному виду спорта: открывается перед записью и ждёт ответа. */
export interface ISportLevelRequest {
  /** Отличает повторный вопрос по тому же виду спорта: модалка начинает с первого шага. */
  id: number;
  sportId: number;
  sportName: string;
  /** Роли, уже сохранённые в профиле по этому виду спорта, — их не теряем. */
  savedRoleCodes: string[];
  /** Роль уже выбрана при записи — повторный вопрос не нужен. */
  hasSelectedRole?: boolean;
  /** `true` — продолжить запись (ответ, «Пропустить», закрытие), `false` — вопрос вытеснен новым. */
  resolve: (shouldContinue: boolean) => void;
}

export interface ISportLevelQuestionStore {
  /** Открытый вопрос; `undefined` — модалка закрыта. */
  request: ISportLevelRequest | undefined;
  /** Задать вопрос; ответ — продолжать ли запись. */
  ask: (request: Omit<ISportLevelRequest, 'id' | 'resolve'>) => Promise<boolean>;
  /** Закрыть вопрос и продолжить запись. */
  finish: () => void;
}

let lastRequestId = 0;

export const useSportLevelQuestionStore = create<ISportLevelQuestionStore>((set, get) => ({
  request: undefined,
  ask: (request) =>
    new Promise<boolean>((resolve) => {
      // Двойное нажатие «Записаться»: прежний вызов не продолжает запись, её продолжит последний.
      get().request?.resolve(false);
      lastRequestId += 1;
      set({ request: { ...request, id: lastRequestId, resolve } });
    }),
  finish: () => {
    get().request?.resolve(true);
    set({ request: undefined });
  },
}));
