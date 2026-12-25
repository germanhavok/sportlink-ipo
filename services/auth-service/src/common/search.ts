/**
 * Нормализует строку поиска: обрезает пробелы и возвращает `undefined`
 * для пустой строки, чтобы фильтр не применялся.
 */
export function normalizeSearch(
  search: string | undefined,
): string | undefined {
  const trimmed = search?.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * Экранирует спецсимволы `LIKE`/`ILIKE` (`\`, `%`, `_`), чтобы строка
 * пользователя искалась как подстрока, а не как шаблон.
 */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}
