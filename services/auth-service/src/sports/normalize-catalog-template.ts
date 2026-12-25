import { ActivityFormat, RegistrationMode } from "../events/activity-format";
import { SportTemplate } from "./sport-template";

const ROLE_CODE = /^[a-z0-9_]{1,40}$/;

/**
 * Приводит сохранённый шаблон каталога к правилам создания встречи, не меняя запись в БД.
 * Сохраняет допустимые коды ролей; для устаревших кодов выдаёт свободные role_N.
 * Публичный ответ и создание встречи используют одинаковые значения закреплённых полей.
 */
export function normalizeCatalogTemplate(
  format: ActivityFormat,
  template: SportTemplate,
): SportTemplate {
  const result = structuredClone(template);
  const codes = new Set(
    result.roles
      .filter((role) => ROLE_CODE.test(role.code))
      .map((role) => role.code),
  );
  let nextCode = 1;
  for (const role of result.roles) {
    if (ROLE_CODE.test(role.code)) continue;
    while (codes.has(`role_${nextCode}`)) nextCode++;
    role.code = `role_${nextCode++}`;
    codes.add(role.code);
  }
  if (![ActivityFormat.PlayerGame, ActivityFormat.Team].includes(format)) {
    result.teamCount = null;
    result.teamSize = null;
  }
  if (format === ActivityFormat.HeadToHead) {
    if (result.minParticipants !== null) {
      result.minParticipants = Math.max(2, Math.min(4, result.minParticipants));
    }
    if (result.maxParticipants !== null) {
      result.maxParticipants = Math.max(
        result.minParticipants ?? 2,
        Math.min(4, result.maxParticipants),
      );
    }
  }
  if (format === ActivityFormat.Team) {
    result.registrationMode = RegistrationMode.Application;
    result.minParticipants = null;
    result.maxParticipants = null;
  }
  return result;
}
