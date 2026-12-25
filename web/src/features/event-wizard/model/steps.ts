import type { ZodType } from 'zod';
import type { IEventWizardSchemaContext } from './schema';
import {
  createEventWizardSchema,
  createWhenStepSchema,
  descriptionStepSchema,
  whatStepSchema,
  whereStepSchema,
} from './schema';
import type { IEventWizardValues } from './values';

/** Шаги мастера по порядку: «Что» → «Когда» → «Где» → «Описание» → «Проверьте». */
export const EVENT_WIZARD_STEPS = ['what', 'when', 'where', 'description', 'review'] as const;

export type IEventWizardStep = (typeof EVENT_WIZARD_STEPS)[number];

/** Шаги с вопросами; на «Проверьте» — сводка и блоки настроек. */
export type IEventWizardQuestionStep = Exclude<IEventWizardStep, 'review'>;

export const EVENT_WIZARD_STEP_TITLES: Record<IEventWizardStep, string> = {
  what: 'Что',
  when: 'Когда',
  where: 'Где',
  description: 'Описание',
  review: 'Проверьте',
};

/** Поля каждого шага — для `trigger(fields)` формы и подсветки шага по ошибке сервера. */
export const EVENT_WIZARD_STEP_FIELDS: Record<IEventWizardQuestionStep, readonly (keyof IEventWizardValues)[]> = {
  what: ['sportId', 'customSportName'],
  when: ['startsAt', 'durationMinutes', 'endsAt', 'allowLateJoin'],
  where: ['locationType', 'location', 'latitude', 'longitude', 'onlineLink'],
  description: ['title', 'description'],
};

/** Состояние навигации: текущий шаг и значения формы. */
export interface IEventWizardState {
  current: IEventWizardStep;
  values: IEventWizardValues;
}

const getStepSchema = (step: IEventWizardQuestionStep, now?: () => Date): ZodType => {
  switch (step) {
    case 'what':
      return whatStepSchema;
    case 'when':
      return createWhenStepSchema(now);
    case 'where':
      return whereStepSchema;
    case 'description':
      return descriptionStepSchema;
  }
};

/** Ответы на вопросы шага корректны. «Проверьте» проверяется целиком — `getFirstInvalidStep`. */
export const isStepValid = (
  step: IEventWizardQuestionStep,
  values: IEventWizardValues,
  context: Pick<IEventWizardSchemaContext, 'now'> = {},
): boolean => getStepSchema(step, context.now).safeParse(values).success;

/** Следующий шаг, если текущий заполнен корректно; иначе — остаёмся на текущем. С «Проверьте» дальше некуда. */
export const getNextStep = (
  { current, values }: IEventWizardState,
  context: Pick<IEventWizardSchemaContext, 'now'> = {},
): IEventWizardStep => {
  if (current === 'review' || !isStepValid(current, values, context)) {
    return current;
  }
  return EVENT_WIZARD_STEPS[EVENT_WIZARD_STEPS.indexOf(current) + 1];
};

/** Предыдущий шаг; на первом — `null`. */
export const getPrevStep = (current: IEventWizardStep): IEventWizardStep | null => {
  const index = EVENT_WIZARD_STEPS.indexOf(current);
  return index > 0 ? EVENT_WIZARD_STEPS[index - 1] : null;
};

/**
 * Шаг, к которому относится поле (в т.ч. путь из ответа сервера: `roles.0.name`, `latitude`).
 * Поля блоков настроек и неизвестные поля — «Проверьте».
 */
export const getStepForField = (field: string): IEventWizardStep => {
  const [root] = field.split('.');
  const step = (Object.keys(EVENT_WIZARD_STEP_FIELDS) as IEventWizardQuestionStep[]).find((item) =>
    EVENT_WIZARD_STEP_FIELDS[item].some((name) => name === root),
  );
  return step ?? 'review';
};

/**
 * Первый шаг с ошибкой перед публикацией: сначала шаги с вопросами по порядку, затем блоки настроек
 * («Проверьте»). `null` — всё корректно, можно отправлять.
 */
export const getFirstInvalidStep = (
  values: IEventWizardValues,
  context: IEventWizardSchemaContext,
): IEventWizardStep | null => {
  const result = createEventWizardSchema(context).safeParse(values);
  if (result.success) {
    return null;
  }

  const steps = new Set(result.error.issues.map((issue) => getStepForField(issue.path.map(String).join('.'))));
  return EVENT_WIZARD_STEPS.find((step) => steps.has(step)) ?? 'review';
};
