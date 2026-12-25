/**
 * Приводит логин к виду хранения: без пробелов по краям и в нижнем
 * регистре. Так логин уникален без учёта регистра.
 */
export function normalizeLogin(login: string): string {
  return login.trim().toLowerCase();
}
