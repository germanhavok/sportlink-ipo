/**
 * Форматы активностей (событий).
 */
export enum ActivityFormat {
  OpenGroup = "open_group",
  PlayerGame = "player_game",
  HeadToHead = "head_to_head",
  CoachedSession = "coached_session",
  Team = "team",
}

/**
 * Режим регистрации на активность: свободная запись или заявка с
 * подтверждением организатора.
 */
export enum RegistrationMode {
  Free = "free",
  Application = "application",
}

/**
 * Жизненный цикл публикации активности.
 */
export enum EventStatus {
  Cancelled = "cancelled",
  Published = "published",
  Unpublished = "unpublished",
  Deleted = "deleted",
}

/**
 * Поля значения события, обязательность которых может задаваться форматом.
 */
export type EventField =
  "minParticipants" | "maxParticipants" | "levelMin" | "hostName";

/**
 * Описание формата активности: русская подпись, допустимые режимы
 * регистрации и поля, обязательные для заполнения.
 */
export interface ActivityFormatMeta {
  format: ActivityFormat;
  label: string;
  allowedModes: RegistrationMode[];
  requiredFields: EventField[];
}

/**
 * Справочник форматов активностей для валидации и интерфейса.
 */
export const ACTIVITY_FORMATS: ActivityFormatMeta[] = [
  {
    format: ActivityFormat.OpenGroup,
    label: "Открытая групповая активность",
    allowedModes: [RegistrationMode.Free, RegistrationMode.Application],
    requiredFields: [],
  },
  {
    format: ActivityFormat.PlayerGame,
    label: "Игра с нужным числом игроков",
    allowedModes: [RegistrationMode.Free, RegistrationMode.Application],
    requiredFields: ["minParticipants", "maxParticipants"],
  },
  {
    format: ActivityFormat.HeadToHead,
    label: "Один на один или пара на пару",
    allowedModes: [RegistrationMode.Free, RegistrationMode.Application],
    requiredFields: ["minParticipants", "maxParticipants", "levelMin"],
  },
  {
    format: ActivityFormat.CoachedSession,
    label: "Занятие с тренером или ведущим",
    allowedModes: [RegistrationMode.Free, RegistrationMode.Application],
    requiredFields: ["maxParticipants", "hostName"],
  },
  {
    format: ActivityFormat.Team,
    label: "Командная заявка",
    allowedModes: [RegistrationMode.Application],
    requiredFields: [],
  },
];
