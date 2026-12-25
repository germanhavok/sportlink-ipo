/**
 * Превращает пустую строку в `null`, чтобы необязательные текстовые поля
 * профиля хранились либо со значением, либо как `NULL`.
 */
export function emptyToNull(value: string | null | undefined): string | null {
  return value === undefined || value === null || value.trim() === ""
    ? null
    : value;
}
