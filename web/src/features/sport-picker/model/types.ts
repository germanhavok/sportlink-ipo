import type { IActivityFormat } from '@/entities/event';
import type { ISportTemplate } from '@/entities/sport';

/**
 * Выбор в «Что»: вид из справочника или уже указанный свой вариант,
 * либо новое название, которого ещё нет.
 */
export type ISportPickerValue =
  | {
      kind: 'sport';
      sportId: number;
      name: string;
      isAdminDefined: boolean;
      defaultFormat: IActivityFormat;
      template: ISportTemplate | null;
    }
  | { kind: 'custom'; customSportName: string };

/** Название из справочника или списка своих вариантов — то, что можно нажать. */
export interface IPickerSport {
  id: number;
  name: string;
}

/**
 * Что показать под полем поиска. `customName` — текст кнопки «Указать своё»;
 * `null`, если кнопку показывать нельзя.
 */
export interface IPickerView {
  mode: 'tiles' | 'matches' | 'empty';
  suggestions: IPickerSport[];
  alreadyUsed: IPickerSport[];
  customName: string | null;
}
