import { ApiException } from "../common/api-exception";
import { cleanSportName, normalizeSportName } from "./sport-name";
import { SportsRepository } from "./sports.repository";

export const MIN_SPORTS_PER_ORGANIZATION = 1;
export const MAX_SPORTS_PER_ORGANIZATION = 20;

export interface SportSelection {
  sportIds: readonly number[];
  newSportNames: readonly string[];
}

/**
 * Превращает выбор видов спорта организации в итоговый список id.
 * Проверяет, что все `sportIds` существуют в `sports` (официальные или свои), находит или создаёт
 * виды из `newSportNames` (с `createdByUserId`), убирает повторы и
 * проверяет итог: от 1 до 20 видов. Созданные виды откатываются вместе с
 * транзакцией, если запрос дальше упадёт.
 *
 * @param sports репозиторий, привязанный к текущей транзакции
 * @throws ApiException 400, если id не найден или итог вне диапазона 1..20
 */
export async function resolveSportSelection(
  sports: SportsRepository,
  selection: SportSelection,
  createdByUserId: number,
): Promise<number[]> {
  const requestedIds = [...new Set(selection.sportIds)];
  const found = (
    await Promise.all(requestedIds.map((id) => sports.findById(id)))
  ).filter((sport) => sport !== null);
  const foundIds = new Set(found.map((sport) => sport.id));
  const missingIds = requestedIds.filter((id) => !foundIds.has(id));
  if (missingIds.length > 0) {
    throw ApiException.badRequest(
      "Указан неизвестный вид спорта",
      missingIds.map((id) => `sportIds: вид спорта с id ${id} не найден`),
    );
  }

  const namesByKey = new Map<string, string>();
  for (const rawName of selection.newSportNames) {
    const key = normalizeSportName(rawName);
    if (!namesByKey.has(key)) {
      namesByKey.set(key, cleanSportName(rawName));
    }
  }
  const result = [...requestedIds];
  for (const name of namesByKey.values()) {
    const sport = await sports.findOrCreateCustom(name, createdByUserId);
    if (!result.includes(sport.id)) {
      result.push(sport.id);
    }
  }

  if (
    result.length < MIN_SPORTS_PER_ORGANIZATION ||
    result.length > MAX_SPORTS_PER_ORGANIZATION
  ) {
    throw ApiException.badRequest(
      `Укажите от ${MIN_SPORTS_PER_ORGANIZATION} до ${MAX_SPORTS_PER_ORGANIZATION} видов спорта`,
      [`sportIds: выбрано видов спорта: ${result.length}`],
    );
  }
  return result;
}
