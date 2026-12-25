import { TypeOrmEventRemindersRepository } from "../event-reminders/typeorm-event-reminders.repository";
import { TypeOrmPostsRepository } from "../posts/typeorm-posts.repository";
import { TypeOrmSubscriptionsRepository } from "../subscriptions/typeorm-subscriptions.repository";
import { TypeOrmPostModerationRepository } from "../post-moderation/typeorm-post-moderation.repository";
import { TypeOrmInvitesRepository } from "../invites/typeorm-invites.repository";
import { TypeOrmEventBansRepository } from "../participations/typeorm-event-bans.repository";
import { TypeOrmParticipationsRepository } from "../participations/typeorm-participations.repository";
import { TypeOrmNotificationsRepository } from "../notifications/typeorm-notifications.repository";
import { TypeOrmCommentsRepository } from "../comments/typeorm-comments.repository";
import { DataSource, EntityManager } from "typeorm";
import { TypeOrmEventsRepository } from "../events/typeorm-events.repository";
import { TypeOrmSessionsRepository } from "../auth/typeorm-sessions.repository";
import { TypeOrmOrganizationsRepository } from "../organizations/typeorm-organizations.repository";
import { TypeOrmSportsRepository } from "../sports/typeorm-sports.repository";
import { TypeOrmUsersRepository } from "../users/typeorm-users.repository";
import { TypeOrmProfilesRepository } from "../profiles/typeorm-profiles.repository";
import { TypeOrmPushTokensRepository } from "../push/typeorm-push-tokens.repository";
import {
  runAfterCommit,
  TransactionalRepositories,
  TransactionRunner,
} from "./transaction-runner";

/**
 * Создаёт набор TypeORM-репозиториев поверх одного `EntityManager`.
 *
 * @param afterCommit куда откладывать эффекты; по умолчанию — выполнять сразу (вне транзакции)
 */
export function createTypeOrmRepositories(
  manager: EntityManager,
  afterCommit: (callback: () => void) => void = (callback) =>
    runAfterCommit([callback]),
): TransactionalRepositories {
  return {
    eventReminders: new TypeOrmEventRemindersRepository(manager),
    posts: new TypeOrmPostsRepository(manager),
    subscriptions: new TypeOrmSubscriptionsRepository(manager),
    postModeration: new TypeOrmPostModerationRepository(manager),
    invites: new TypeOrmInvitesRepository(manager),
    eventBans: new TypeOrmEventBansRepository(manager),
    users: new TypeOrmUsersRepository(manager),
    sports: new TypeOrmSportsRepository(manager),
    organizations: new TypeOrmOrganizationsRepository(manager),
    sessions: new TypeOrmSessionsRepository(manager),
    events: new TypeOrmEventsRepository(manager),
    participations: new TypeOrmParticipationsRepository(manager),
    profiles: new TypeOrmProfilesRepository(manager),
    notifications: new TypeOrmNotificationsRepository(manager),
    comments: new TypeOrmCommentsRepository(manager),
    pushTokens: new TypeOrmPushTokensRepository(manager),
    afterCommit,
  };
}

/**
 * Выполняет работу в READ COMMITTED с репозиториями одного `EntityManager`.
 * Каждый statement видит завершённые изменения, включая opt-out напоминаний.
 * Эффекты `afterCommit` выполняются после фиксации и отбрасываются при откате.
 */
export class TypeOrmTransactionRunner implements TransactionRunner {
  constructor(private readonly dataSource: DataSource) {}

  async run<T>(
    work: (repositories: TransactionalRepositories) => Promise<T>,
  ): Promise<T> {
    const callbacks: (() => void)[] = [];
    const result = await this.dataSource.transaction(
      "READ COMMITTED",
      (manager) =>
        work(
          createTypeOrmRepositories(manager, (callback) =>
            callbacks.push(callback),
          ),
        ),
    );
    runAfterCommit(callbacks);
    return result;
  }
}
