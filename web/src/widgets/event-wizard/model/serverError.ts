import {
  EVENT_WIZARD_BLOCKS,
  EVENT_WIZARD_STEPS,
  eventWizardInitialValues,
  getBlockForField,
  getStepForField,
  type IEventWizardBlock,
  type IEventWizardStep,
} from '@/features/event-wizard';
import { getApiErrorDetails, getApiErrorMessage } from '@/shared/api/errors';

const FIELD_NAMES = Object.keys(eventWizardInitialValues);
const FIELD_LABELS: Partial<Record<string, RegExp>> = {
  roles: /(?:^|[^\p{L}])рол(?:ь|и|ей)(?:$|[^\p{L}])/iu,
  teamCount: /(?:^|[^\p{L}])команд(?:а|ы|у|е|ой)?(?:$|[^\p{L}])/iu,
};

/** Находит поля по именам в `details` и русским сообщениям серверных правил состава. */
const findErrorFields = (error: unknown): string[] => {
  const text = [getApiErrorMessage(error, ''), ...getApiErrorDetails(error)].join('\n');
  return FIELD_NAMES.filter(
    (field) => new RegExp(`(^|[^A-Za-z0-9_])${field}([^A-Za-z0-9_]|$)`).test(text) || FIELD_LABELS[field]?.test(text),
  );
};

/**
 * Шаг мастера, к которому относится ошибка 400. Ищет имена полей в сообщении и `details`.
 * Если поля не названы — `null`: сообщение показываем на текущем шаге.
 * При нескольких полях возвращает самый ранний шаг.
 */
export const mapServerErrorToStep = (error: unknown): IEventWizardStep | null => {
  const found = new Set(findErrorFields(error).map(getStepForField));
  return EVENT_WIZARD_STEPS.find((step) => found.has(step)) ?? null;
};

/** Блоки настроек, которые нужно раскрыть по ошибке 400 (поля блоков, названные сервером). */
export const mapServerErrorToBlocks = (error: unknown): IEventWizardBlock[] => {
  const found = new Set(findErrorFields(error).map(getBlockForField));
  return EVENT_WIZARD_BLOCKS.filter((block) => found.has(block));
};
