import type { IActivityFormat } from '@/entities/event';
import type { ISport } from '@/shared/api/sports/model/types';

export interface ISportsFilters {
  search: string;
  format: IActivityFormat | '';
  beginnerOnly: boolean;
  mineOnly: boolean;
}

export const EMPTY_SPORTS_FILTERS: ISportsFilters = { search: '', format: '', beginnerOnly: false, mineOnly: false };

const ALPHABET = [...'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'];

export const hasActiveSportsFilters = (filters: ISportsFilters): boolean =>
  filters.search.trim() !== '' || filters.format !== '' || filters.beginnerOnly || filters.mineOnly;

export const getSportLetter = (name: string): string => name[0]?.toUpperCase().replace('Ё', 'Е') ?? '';

/** Применяет поиск и фильтры к справочнику; `mineIds` — виды спорта из интересов пользователя. */
export const filterSports = (sports: ISport[], filters: ISportsFilters, mineIds: ReadonlySet<number>): ISport[] => {
  const query = filters.search.trim().toLocaleLowerCase('ru');
  return sports.filter(
    (sport) =>
      (query === '' || sport.name.toLocaleLowerCase('ru').includes(query)) &&
      (filters.format === '' || sport.defaultFormat === filters.format) &&
      (!filters.beginnerOnly || sport.template.beginnerFriendly === true) &&
      (!filters.mineOnly || mineIds.has(sport.id)),
  );
};

/** Группы по первой букве в порядке алфавита; названия с другим первым символом попадают в «#». */
export const groupSportsByLetter = (sports: ISport[]): { letter: string; items: ISport[] }[] => {
  const known = new Set(ALPHABET);
  const letterOf = (sport: ISport) => (known.has(getSportLetter(sport.name)) ? getSportLetter(sport.name) : '#');
  return [...ALPHABET, '#']
    .map((letter) => ({ letter, items: sports.filter((sport) => letterOf(sport) === letter) }))
    .filter((group) => group.items.length > 0);
};
