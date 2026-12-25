import type { IActivityFormat } from '@/entities/event';
import type { ISport } from '@/shared/api/sports/model/types';
import type { ISportPickerValue } from './types';

/** Переводит вид из справочника в выбор пикера вместе с живым шаблоном `SportDto.template`. */
export const toCatalogPickerValue = (sport: ISport): ISportPickerValue => ({
  kind: 'sport',
  sportId: sport.id,
  name: sport.name,
  isAdminDefined: sport.isAdminDefined,
  defaultFormat: sport.defaultFormat,
  template: sport.template,
});

/** Уже указанный свой вариант: id строки `sports`, шаблона нет. */
export const toExistingCustomPickerValue = (
  sport: { id: number; name: string },
  defaultFormat: IActivityFormat = 'open_group',
): ISportPickerValue => ({
  kind: 'sport',
  sportId: sport.id,
  name: sport.name,
  isAdminDefined: false,
  defaultFormat,
  template: null,
});

/** Подпись выбранного вида для сводки и скринридера. */
export const getSportPickerLabel = (value: ISportPickerValue): string => {
  if (value.kind === 'custom') {
    return `Свой вариант: ${value.customSportName}`;
  }

  return value.isAdminDefined ? value.name : `Уже указывали: ${value.name}`;
};
