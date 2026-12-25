/**
 * Достаёт токен из заголовка `Authorization: Bearer <token>`. Схема
 * сравнивается без учёта регистра.
 *
 * @returns токен или `null`, если заголовка нет, схема не `Bearer` или токен пуст
 */
export function extractBearerToken(
  header: string | string[] | undefined,
): string | null {
  if (typeof header !== "string") {
    return null;
  }
  const match = /^Bearer[ ]+(\S+)\s*$/i.exec(header);
  return match ? match[1] : null;
}
