import type { IWizardStepPosition, IWizardStepState } from './types';

/** Шаги, которые участвуют в мастере: без неприменимых, в исходном порядке. */
export const getVisibleSteps = <T extends IWizardStepState>(steps: readonly T[]): T[] =>
  steps.filter((step) => !step.isHidden);

/**
 * Текущий шаг с учётом скрытых. Если нужный шаг скрылся (изменился ответ на предыдущем шаге),
 * мастер остаётся рядом: берёт следующий видимый после него, затем предыдущий; неизвестный id — первый шаг.
 */
export const resolveCurrentStepId = (steps: readonly IWizardStepState[], stepId?: string | null): string | null => {
  const visible = getVisibleSteps(steps);
  if (visible.length === 0) {
    return null;
  }

  const rawIndex = stepId == null ? -1 : steps.findIndex((step) => step.id === stepId);
  if (rawIndex === -1) {
    return visible[0].id;
  }
  if (!steps[rawIndex].isHidden) {
    return steps[rawIndex].id;
  }

  const after = steps.slice(rawIndex + 1).find((step) => !step.isHidden);
  const before = steps
    .slice(0, rawIndex)
    .reverse()
    .find((step) => !step.isHidden);

  return (after ?? before ?? visible[0]).id;
};

/** Положение шага среди видимых: «Шаг 2 из 5», первый ли, последний ли. `null` — шаг скрыт или не найден. */
export const getStepPosition = (steps: readonly IWizardStepState[], stepId: string): IWizardStepPosition | null => {
  const visible = getVisibleSteps(steps);
  const index = visible.findIndex((step) => step.id === stepId);
  if (index === -1) {
    return null;
  }

  return {
    index,
    number: index + 1,
    total: visible.length,
    isFirst: index === 0,
    isLast: index === visible.length - 1,
  };
};

/** Следующий видимый шаг; `null` на последнем — дальше только отправка. */
export const getNextStepId = (steps: readonly IWizardStepState[], stepId: string): string | null => {
  const visible = getVisibleSteps(steps);
  const index = visible.findIndex((step) => step.id === stepId);
  if (index === -1) {
    return null;
  }

  return visible[index + 1]?.id ?? null;
};

/** Предыдущий видимый шаг; `null` на первом. */
export const getPrevStepId = (steps: readonly IWizardStepState[], stepId: string): string | null => {
  const visible = getVisibleSteps(steps);
  const index = visible.findIndex((step) => step.id === stepId);
  if (index <= 0) {
    return null;
  }

  return visible[index - 1].id;
};

interface ICanGoNextParams {
  /** Шаг заполнен верно (решает потребитель: RHF `formState`, выбран ли вариант и т. п.). */
  isStepValid: boolean;
  /** Идёт проверка шага или отправка — повторное нажатие не должно сработать. */
  isBusy?: boolean;
}

/** «Далее» и финальная кнопка доступны, только когда шаг заполнен и ничего не отправляется. */
export const canGoNext = ({ isStepValid, isBusy = false }: ICanGoNextParams): boolean => isStepValid && !isBusy;

/** «Пропустить» есть только у необязательного шага, после которого есть куда идти. */
export const canSkipStep = (steps: readonly IWizardStepState[], stepId: string): boolean => {
  const step = steps.find((item) => item.id === stepId);
  if (!step || step.isHidden || !step.isOptional) {
    return false;
  }

  return getNextStepId(steps, stepId) !== null;
};
