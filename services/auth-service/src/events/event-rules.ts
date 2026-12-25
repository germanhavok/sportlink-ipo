import { SkillLevel } from "../profiles/profile-enums";
import { SportRole } from "../sports/sport-template";
import { ApiException } from "../common/api-exception";
import { INT4_MAX } from "../common/dto-fields";
import {
  ActivityFormat,
  RegistrationMode,
  EventStatus,
} from "./activity-format";
import { CreateEventDto, UpdateEventDto } from "./dto/event-input.dto";
import { EventValues, LocationType, JoinState } from "./events.types";

/** Проверяет итоговые значения мероприятия, включая условные требования формата. */
export function resolveEventValues(
  dto: CreateEventDto | UpdateEventDto,
  defaultFormat: ActivityFormat,
  current?: EventValues,
): EventValues {
  const defined = Object.fromEntries(
    Object.entries(dto).filter(([, value]) => value !== undefined),
  );
  const data = { ...current, ...defined };
  if ("priceMinor" in dto || "currency" in dto)
    fail("Платформа поддерживает только бесплатные встречи");
  const format = enumValue(
    data.format === undefined ? defaultFormat : data.format,
    ActivityFormat,
  );
  const locationType = enumValue(
    data.locationType === undefined ? LocationType.Offline : data.locationType,
    LocationType,
  );
  if (
    data.allowLateJoin !== undefined &&
    typeof data.allowLateJoin !== "boolean"
  )
    fail("Некорректное разрешение позднего входа");
  const result: EventValues = {
    specialGroupId: optionalInteger(
      data.specialGroupId,
      "Специальная группа",
      1,
    ),
    sportId: requiredInteger(data.sportId, "Вид спорта", 1),
    title: requiredText(data.title, "Название", 160),
    description: requiredText(data.description, "Описание", 10000),
    location:
      locationType === LocationType.Online
        ? "Онлайн"
        : requiredText(data.location, "Место", 500),
    locationType,
    latitude: coordinate(data.latitude, 90),
    longitude: coordinate(data.longitude, 180),
    onlinePlatform: optionalText(data.onlinePlatform, "Онлайн-платформа", 100),
    privateInfo:
      data.privateInfo == null
        ? null
        : requiredText(
            data.privateInfo,
            "Информация для участников",
            2000,
            true,
          ),
    allowLateJoin:
      data.allowLateJoin === undefined ? false : data.allowLateJoin,
    conditions:
      data.conditions === undefined
        ? ""
        : requiredText(data.conditions, "Условия", 5000, true),
    format,
    registrationMode: enumValue(
      data.registrationMode === undefined
        ? [ActivityFormat.CoachedSession, ActivityFormat.Team].includes(format)
          ? RegistrationMode.Application
          : RegistrationMode.Free
        : data.registrationMode,
      RegistrationMode,
    ),
    startsAt: requiredDate(data.startsAt),
    endsAt: data.endsAt == null ? null : requiredDate(data.endsAt),
    minParticipants: optionalInteger(
      data.minParticipants,
      "Минимум участников",
      1,
    ),
    maxParticipants: optionalInteger(
      data.maxParticipants,
      "Максимум участников",
      1,
    ),
    levelMin:
      data.levelMin == null ? null : enumValue(data.levelMin, SkillLevel),
    levelMax:
      data.levelMax == null ? null : enumValue(data.levelMax, SkillLevel),
    beginnerFriendly: booleanValue(data.beginnerFriendly, true),
    waitlistEnabled: booleanValue(data.waitlistEnabled, false),
    equipment: equipmentValue(data.equipment),
    roles: rolesValue(data.roles),
    applicationQuestion: optionalText(
      data.applicationQuestion,
      "Вопрос к заявке",
      300,
    ),
    prizes: optionalText(data.prizes, "Призы", 300),
    teamCount: optionalInteger(data.teamCount, "Количество команд", 1, 20),
    teamSize: optionalInteger(data.teamSize, "Размер команды", 1, 100),
    seriesSourceEventId: current?.seriesSourceEventId ?? null,
    templateSnapshot: current?.templateSnapshot ?? null,
    skillLevel: optionalText(data.skillLevel, "Уровень", 200),
    hostName: optionalText(data.hostName, "Ведущий", 200),
    minAge: optionalInteger(data.minAge, "Минимальный возраст", 0, 120),
    maxAge: optionalInteger(data.maxAge, "Максимальный возраст", 0, 120),
  };
  const levels = Object.values(SkillLevel);
  if (
    result.levelMin !== null &&
    result.levelMax !== null &&
    levels.indexOf(result.levelMin) > levels.indexOf(result.levelMax)
  )
    fail("Минимальный уровень превышает максимальный");
  if (
    (result.teamCount !== null || result.teamSize !== null) &&
    ![ActivityFormat.PlayerGame, ActivityFormat.Team].includes(format)
  )
    fail("Команды допустимы только для игры с составом и командного формата");
  if ((result.teamCount === null) !== (result.teamSize === null))
    fail("Укажите количество команд и размер команды вместе");
  if (result.endsAt && result.endsAt <= result.startsAt)
    fail("Время окончания должно быть позже начала");
  if (
    result.minParticipants !== null &&
    result.maxParticipants !== null &&
    result.minParticipants > result.maxParticipants
  )
    fail("Минимум участников превышает максимум");
  if (
    result.minAge !== null &&
    result.maxAge !== null &&
    result.minAge > result.maxAge
  )
    fail("Минимальный возраст превышает максимальный");
  if (
    result.format === ActivityFormat.PlayerGame &&
    (result.minParticipants === null || result.maxParticipants === null)
  )
    fail("Для игры укажите минимум и максимум участников");
  if (
    result.format === ActivityFormat.HeadToHead &&
    (result.minParticipants === null ||
      result.maxParticipants === null ||
      result.minParticipants < 2 ||
      result.maxParticipants > 4 ||
      !result.levelMin)
  )
    fail(
      "Для встречи один на один или пара на пару нужны 2–4 участника и уровень",
    );
  if (
    result.format === ActivityFormat.CoachedSession &&
    (result.maxParticipants === null || !result.hostName)
  )
    fail("Для занятия укажите ведущего и максимум участников");
  if (
    result.format === ActivityFormat.Team &&
    (result.registrationMode !== RegistrationMode.Application ||
      result.minParticipants !== null ||
      result.maxParticipants !== null)
  )
    fail("Командный формат допускает только заявку без индивидуального лимита");
  if (result.locationType === LocationType.Offline) {
    if (result.latitude === null || result.longitude === null)
      fail("Для офлайн-встречи укажите адрес и координаты");
    result.onlinePlatform = null;
  } else {
    if (!result.onlinePlatform) fail("Укажите, где проходит онлайн-встреча");
    if (result.latitude !== null || result.longitude !== null)
      fail("У онлайн-встречи не должно быть координат");
  }
  return result;
}

/** Запрещает публикацию и перенос опубликованного мероприятия в прошлое. */
export function requireFutureStart(startsAt: Date, now: Date): void {
  if (startsAt.getTime() <= now.getTime())
    fail("Начало публикуемого мероприятия должно быть в будущем");
}

/** Вычисляет окончание, используя стандартную длительность при отсутствии явного конца. */
export function eventEndsAt(
  event: Pick<EventValues, "startsAt" | "endsAt">,
): Date {
  return event.endsAt ?? new Date(event.startsAt.getTime() + 60 * 60000);
}

/** Определяет доступность записи независимо от наличия свободных мест. */
export function eventJoinState(
  event: Pick<EventValues, "startsAt" | "endsAt" | "allowLateJoin"> & {
    status: EventStatus;
  },
  now: Date,
): JoinState {
  if (event.status !== EventStatus.Published || now >= eventEndsAt(event))
    return JoinState.Closed;
  if (now < event.startsAt) return JoinState.Open;
  return event.allowLateJoin ? JoinState.StartedLateJoinOpen : JoinState.Closed;
}

function booleanValue(value: unknown, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  if (typeof value !== "boolean") fail("Ожидается логическое значение");
  return value;
}
function equipmentValue(value: unknown): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 20)
    fail("Некорректный инвентарь");
  return value.map((v) => requiredText(v, "Инвентарь", 60));
}
function rolesValue(value: unknown): SportRole[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 10) fail("Некорректные роли");
  const roles = value.map((role: unknown) => {
    if (!role || typeof role !== "object") fail("Некорректная роль");
    const r = role as Record<string, unknown>;
    const code = requiredText(r.code, "Код роли", 40);
    if (!/^[a-z0-9_]+$/.test(code)) fail("Некорректный код роли");
    return {
      code,
      name: requiredText(r.name, "Роль", 60),
      defaultCount: requiredInteger(r.defaultCount, "Мест роли", 1, 50),
    };
  });
  if (new Set(roles.map((r) => r.code)).size !== roles.length)
    fail("Коды ролей не должны повторяться");
  return roles;
}
function coordinate(value: unknown, limit: number): number | null {
  if (value == null) return null;
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    Math.abs(value) > limit
  )
    fail("Некорректные координаты");
  return value;
}

function fail(message: string): never {
  throw ApiException.badRequest(message);
}
function requiredText(
  value: unknown,
  label: string,
  max: number,
  empty = false,
): string {
  if (
    typeof value !== "string" ||
    value.trim().length > max ||
    (!empty && !value.trim())
  )
    fail(`${label}: некорректное значение`);
  return value.trim();
}
function optionalText(
  value: unknown,
  label: string,
  max: number,
): string | null {
  return value == null ? null : requiredText(value, label, max);
}
function requiredInteger(
  value: unknown,
  label: string,
  min: number,
  max = INT4_MAX,
): number {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < min ||
    value > max
  )
    fail(`${label}: некорректное целое число`);
  return value;
}
function optionalInteger(
  value: unknown,
  label: string,
  min: number,
  max = INT4_MAX,
): number | null {
  return value == null ? null : requiredInteger(value, label, min, max);
}
function enumValue<T extends string>(
  value: unknown,
  enumeration: Record<string, T>,
): T {
  const found = Object.values(enumeration).find((item) => item === value);
  if (found === undefined)
    fail("Недопустимое значение формата или режима записи");
  return found;
}
function requiredDate(value: unknown): Date {
  if (value instanceof Date && Number.isFinite(value.getTime()))
    return new Date(value);
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(
      value,
    )
  )
    fail("Ожидается время ISO 8601 с часовым поясом");
  const parsed = new Date(value);
  const day = value.slice(0, 10);
  if (
    !Number.isFinite(parsed.getTime()) ||
    new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) !== day
  )
    fail("Некорректная дата");
  return parsed;
}
