import { SpecialGroup } from "../special-groups/special-group.entity";
import { AuthorPost } from "../social/post.entity";
import { AuthorSubscription } from "../social/subscription.entity";
import { PostgresConnectionOptions } from "typeorm/driver/postgres/PostgresConnectionOptions";
import { Notification } from "../notifications/notification.entity";
import { AuthSession } from "../auth/auth-session.entity";
import { MIGRATIONS } from "../migrations";
import { Organization } from "../organizations/organization.entity";
import { Sport } from "../sports/sport.entity";
import { SportTerm } from "../sports/sport-term.entity";
import { User } from "../users/user.entity";
import { EventTeam, EventRoleSlot } from "../events/event-composition.entity";
import { ActivityEvent } from "../events/activity-event.entity";
import { EventDuplication } from "../events/event-duplication.entity";
import { EventParticipation } from "../participations/event-participation.entity";
import { EventComment } from "../comments/event-comment.entity";
import { UserProfile } from "../profiles/user-profile.entity";
import { UserSportInterest } from "../profiles/user-sport-interest.entity";

import { EventInvite } from "../invites/event-invite.entity";
import { EventBan } from "../participations/event-ban.entity";
import { EventFeedback } from "../recommendations/event-feedback.entity";
import { UserPublicProfile } from "../public-profiles/user-public-profile.entity";
import { PushToken } from "../push/push-token.entity";

export type EnvReader = (name: string) => string | undefined;

export const ENTITIES = [
  SpecialGroup,
  AuthorPost,
  AuthorSubscription,
  User,
  Sport,
  SportTerm,
  Organization,
  AuthSession,
  ActivityEvent,
  EventDuplication,
  EventParticipation,
  EventComment,
  UserProfile,
  UserSportInterest,
  Notification,
  EventInvite,
  EventTeam,
  EventRoleSlot,
  EventBan,
  EventFeedback,
  UserPublicProfile,
  PushToken,
];

const DEFAULT_POSTGRES_PORT = 5432;

/**
 * Разбирает порт PostgreSQL из переменной окружения.
 *
 * @param raw значение `POSTGRES_PORT`; пустое значение даёт порт по умолчанию 5432
 * @throws Error, если значение не целое число в диапазоне 1..65535
 */
export function parsePort(raw: string | undefined): number {
  if (raw === undefined || raw.trim() === "") {
    return DEFAULT_POSTGRES_PORT;
  }
  const value = raw.trim();
  const port = Number(value);
  if (!/^\d+$/.test(value) || port < 1 || port > 65535) {
    throw new Error(
      `POSTGRES_PORT должен быть целым числом от 1 до 65535, получено: "${raw}"`,
    );
  }
  return port;
}

/**
 * Собирает настройки подключения TypeORM к PostgreSQL из переменных
 * окружения. Схема не синхронизируется автоматически; миграции применяются
 * до запуска API и worker; `DB_MIGRATIONS_RUN=false` отключает автозапуск.
 * CLI и тестовые источники данных отключают его отдельно.
 */
export function buildPostgresOptions(
  env: EnvReader,
): PostgresConnectionOptions {
  return {
    type: "postgres",
    host: env("POSTGRES_HOST") || "localhost",
    port: parsePort(env("POSTGRES_PORT")),
    username: env("POSTGRES_USER") || "postgres",
    password: env("POSTGRES_PASSWORD"),
    database: env("POSTGRES_DB") || "postgres",
    entities: ENTITIES,
    migrations: MIGRATIONS,
    migrationsRun: env("DB_MIGRATIONS_RUN") !== "false",
    synchronize: false,
  };
}
