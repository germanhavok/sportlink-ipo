import { ApiException } from "./api-exception";
import { INT4_MAX } from "./dto-fields";

/** Разбирает обязательный сильный ETag одной версии ресурса. */
export function parseResourceVersion(header: string | undefined): number {
  if (header === undefined)
    throw new ApiException(428, "Передайте версию ресурса в If-Match");
  if (!/^"[1-9]\d*"$/.test(header))
    throw ApiException.badRequest("Некорректный If-Match");
  const value = Number(header.slice(1, -1));
  if (!Number.isSafeInteger(value) || value > INT4_MAX)
    throw ApiException.badRequest("Некорректный If-Match");
  return value;
}

/** Отклоняет изменение устаревшей версии, не перезаписывая новые данные. */
export function assertResourceVersion(actual: number, expected: number): void {
  if (actual !== expected)
    throw new ApiException(412, "Ресурс уже изменён: обновите данные");
}

export function etag(version: number): string {
  return `"${version}"`;
}
