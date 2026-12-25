import type { ISport } from '@/shared/api/sports/model/types';
import { ORGANIZATION_LIMITS } from './limits';

/** Убирает лишние пробелы, сохраняя написание: «  Настольный   теннис » → «Настольный теннис». */
export const cleanSportName = (name: string): string => name.trim().replace(/\s+/g, ' ');

/**
 * Ключ сравнения названий — так же, как нормализует бэкенд: trim, схлопывание пробелов, нижний регистр, ё → е.
 * Нужен, чтобы не отправлять как «свой вариант» вид спорта, который уже есть в справочнике.
 */
export const normalizeSportName = (name: string): string => cleanSportName(name).toLowerCase().replace(/ё/g, 'е');

export type IAddCustomSportStatus =
  'added' | 'selected-existing' | 'already-selected' | 'already-added' | 'limit-reached';

export interface IAddCustomSportParams {
  name: string;
  sports: ISport[];
  sportIds: number[];
  newSportNames: string[];
}

export interface IAddCustomSportResult {
  status: IAddCustomSportStatus;
  sportIds: number[];
  newSportNames: string[];
  /** Название, под которым вид спорта оказался в форме (из справочника или очищенное введённое). */
  sportName: string;
}

/**
 * Добавляет свой вариант вида спорта: если такой уже есть в справочнике — отмечает его,
 * иначе кладёт очищенное название в `newSportNames` (с учётом лимита и дубликатов).
 */
export const addCustomSport = ({
  name,
  sports,
  sportIds,
  newSportNames,
}: IAddCustomSportParams): IAddCustomSportResult => {
  const cleanedName = cleanSportName(name);
  const normalizedName = normalizeSportName(name);
  const unchanged = { sportIds, newSportNames };

  const existingSport = sports.find((sport) => normalizeSportName(sport.name) === normalizedName);
  if (existingSport) {
    if (sportIds.includes(existingSport.id)) {
      return { ...unchanged, status: 'already-selected', sportName: existingSport.name };
    }

    return {
      status: 'selected-existing',
      sportIds: [...sportIds, existingSport.id],
      newSportNames,
      sportName: existingSport.name,
    };
  }

  const existingCustomName = newSportNames.find((customName) => normalizeSportName(customName) === normalizedName);
  if (existingCustomName) {
    return { ...unchanged, status: 'already-added', sportName: existingCustomName };
  }

  if (newSportNames.length >= ORGANIZATION_LIMITS.newSportNamesMax) {
    return { ...unchanged, status: 'limit-reached', sportName: cleanedName };
  }

  return { status: 'added', sportIds, newSportNames: [...newSportNames, cleanedName], sportName: cleanedName };
};

/** Сообщение пользователю о результате добавления своего вида спорта. */
export const getAddCustomSportMessage = ({
  status,
  sportName,
}: Pick<IAddCustomSportResult, 'status' | 'sportName'>) => {
  switch (status) {
    case 'added':
      return `«${sportName}» добавлен в список.`;
    case 'selected-existing':
      return `«${sportName}» уже есть в списке — мы его отметили.`;
    case 'already-selected':
      return `«${sportName}» уже отмечен.`;
    case 'already-added':
      return `«${sportName}» уже добавлен.`;
    case 'limit-reached':
      return `Можно добавить не больше ${ORGANIZATION_LIMITS.newSportNamesMax} своих видов спорта.`;
  }
};

/** Объединяет справочник с видами спорта организации, чтобы уже выбранные варианты всегда были в списке. */
export const mergeSportOptions = (sports: ISport[], extraSports: ISport[] = []): ISport[] => {
  const byId = new Map<number, ISport>();
  for (const sport of [...sports, ...extraSports]) {
    if (!byId.has(sport.id)) {
      byId.set(sport.id, sport);
    }
  }

  return Array.from(byId.values());
};
