import type { ReactNode } from 'react';

/** То, что нужно логике переходов: идентификатор и признаки пропуска. */
export interface IWizardStepState {
  /** Стабильный идентификатор шага: по нему мастер помнит, где человек, даже если часть шагов скрылась. */
  id: string;
  /** Шаг сейчас неприменим (например, «Команды» для формата без команд): его нет в счётчике и переходах. */
  isHidden?: boolean;
  /** Шаг можно пропустить кнопкой «Пропустить», не заполняя. */
  isOptional?: boolean;
}

export interface IWizardStep extends IWizardStepState {
  /** Вопрос шага — заголовок, на который переходит фокус. */
  title: string;
  /** Пояснение под заголовком. */
  description?: ReactNode;
  /** Поля шага. Рендерится только текущий шаг — данные должны жить во внешнем состоянии (react-hook-form). */
  content: ReactNode;
}

export interface IWizardStepPosition {
  /** Индекс среди видимых шагов, с нуля. */
  index: number;
  /** Номер для человека, с единицы: «Шаг {number} из {total}». */
  number: number;
  total: number;
  isFirst: boolean;
  isLast: boolean;
}
