import type { ISport } from '@/shared/api/sports/model/types';
import type { IEventEditorFormValues } from './transforms';

type ILockedField = 'format' | 'registrationMode' | 'minAge' | 'maxAge';

/** Поля формы, которые справочник закрепил за официальным видом спорта: организатор их не меняет. */
export const getLockedEventFields = (sport: ISport | undefined): readonly ILockedField[] => {
  if (!sport?.isAdminDefined || !sport.template) return [];
  const locked: readonly string[] = sport.template.lockedFields;
  return (['format', 'registrationMode', 'minAge', 'maxAge'] as const).filter((field) => locked.includes(field));
};

/** Значения закреплённых полей из шаблона вида спорта. */
export const getLockedFormPatch = (sport: ISport): Partial<IEventEditorFormValues> => {
  const { template } = sport;
  const patch: Partial<IEventEditorFormValues> = {};
  if (!template) return patch;
  for (const field of getLockedEventFields(sport)) {
    if (field === 'format') patch.format = sport.defaultFormat;
    else if (field === 'registrationMode') patch.registrationMode = template.registrationMode ?? '';
    else patch[field] = template[field] === null ? '' : String(template[field]);
  }
  return patch;
};
