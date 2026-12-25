import type { IEventWizardValues, ILockableEventField, ISportTemplateRole } from '@/features/event-wizard';
import type { Control, UseFormSetValue } from 'react-hook-form';

/** Общие свойства редакторов блоков настроек мастера. */
export interface IWizardBlockProps {
  control: Control<IEventWizardValues>;
  setValue: UseFormSetValue<IEventWizardValues>;
  /** Текущие значения формы (`useWatch` мастера). */
  values: IEventWizardValues;
  /** Поля, закреплённые справочником: показываются с замком, без поля ввода. */
  lockedFields: readonly ILockableEventField[];
}

/** Что предложил шаблон: роли и «Что взять» можно вернуть одной кнопкой после удаления. */
export interface IWizardTemplateHints {
  roles: readonly ISportTemplateRole[];
  equipment: readonly string[];
}

/** Изменение из кода (кнопки блоков): значение помечается изменённым и проверяется. */
export const SET_OPTIONS = { shouldDirty: true, shouldTouch: true, shouldValidate: true } as const;
