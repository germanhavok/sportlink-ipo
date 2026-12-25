import { EventRemindersRepository } from "../event-reminders/event-reminders.repository";
import { NotificationsRepository } from "../notifications/notifications.repository";
import { CommentsRepository } from "../comments/comments.repository";
import { EventsRepository } from "../events/events.repository";
import { ParticipationsRepository } from "../participations/participations.repository";
import { SessionsRepository } from "../auth/sessions.repository";
import { OrganizationsRepository } from "../organizations/organizations.repository";
import { SportsRepository } from "../sports/sports.repository";
import { UsersRepository } from "../users/users.repository";
import { ProfilesRepository } from "../profiles/profiles.repository";

import { InvitesRepository } from "../invites/invites.repository";
import { EventBansRepository } from "../participations/event-bans.repository";
import { PushTokensRepository } from "../push/push-tokens.repository";
import { Logger } from "@nestjs/common";

import {
  PostsRepository,
  SubscriptionsRepository,
  PostModerationRepository,
} from "../social/social.repository";

export interface TransactionalRepositories {
  eventReminders: EventRemindersRepository;
  posts: PostsRepository;
  subscriptions: SubscriptionsRepository;
  postModeration: PostModerationRepository;
  invites: InvitesRepository;
  eventBans: EventBansRepository;
  users: UsersRepository;
  sports: SportsRepository;
  organizations: OrganizationsRepository;
  sessions: SessionsRepository;
  events: EventsRepository;
  participations: ParticipationsRepository;
  profiles: ProfilesRepository;
  notifications: NotificationsRepository;
  comments: CommentsRepository;
  pushTokens: PushTokensRepository;
  /**
   * Откладывает побочный эффект (например, отправку пуша) до фиксации
   * транзакции; при откате он не выполняется. Вне транзакции выполняется сразу.
   */
  afterCommit(callback: () => void): void;
}

/**
 * Выполняет работу в одной транзакции БД. Репозитории, переданные в
 * `work`, работают внутри неё; исключение из `work` откатывает все изменения.
 */
export interface TransactionRunner {
  run<T>(
    work: (repositories: TransactionalRepositories) => Promise<T>,
  ): Promise<T>;
}

export const TRANSACTION_RUNNER = Symbol("TRANSACTION_RUNNER");

const afterCommitLogger = new Logger("AfterCommit");

/**
 * Выполняет отложенные до фиксации транзакции эффекты. Ошибка одного
 * эффекта логируется и не мешает остальным и уже зафиксированному ответу.
 */
export function runAfterCommit(callbacks: readonly (() => void)[]): void {
  for (const callback of callbacks) {
    try {
      callback();
    } catch (error) {
      afterCommitLogger.error(
        "Эффект после фиксации транзакции завершился ошибкой",
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
