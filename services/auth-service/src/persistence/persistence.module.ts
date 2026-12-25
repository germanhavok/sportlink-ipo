import { EVENT_REMINDERS_REPOSITORY } from "../event-reminders/event-reminders.repository";
import { TypeOrmEventRemindersRepository } from "../event-reminders/typeorm-event-reminders.repository";
import { SPECIAL_GROUPS_REPOSITORY } from "../special-groups/special-groups.repository";
import { TypeOrmSpecialGroupsRepository } from "../special-groups/typeorm-special-groups.repository";
import {
  POSTS_REPOSITORY,
  SUBSCRIPTIONS_REPOSITORY,
  POST_MODERATION_REPOSITORY,
} from "../social/social.repository";
import { TypeOrmPostsRepository } from "../posts/typeorm-posts.repository";
import { TypeOrmSubscriptionsRepository } from "../subscriptions/typeorm-subscriptions.repository";
import { TypeOrmPostModerationRepository } from "../post-moderation/typeorm-post-moderation.repository";
import { AUTHORS_REPOSITORY } from "../social/authors.repository";
import { TypeOrmAuthorsRepository } from "../social/typeorm-authors.repository";
import { PARTICIPATIONS_REPOSITORY } from "../participations/participations.repository";
import { TypeOrmParticipationsRepository } from "../participations/typeorm-participations.repository";
import { INVITES_REPOSITORY } from "../invites/invites.repository";
import { TypeOrmInvitesRepository } from "../invites/typeorm-invites.repository";
import { Global, Module } from "@nestjs/common";
import { DataSource } from "typeorm";
import { EVENTS_REPOSITORY } from "../events/events.repository";
import { TypeOrmEventsRepository } from "../events/typeorm-events.repository";
import { SESSIONS_REPOSITORY } from "../auth/sessions.repository";
import { TypeOrmSessionsRepository } from "../auth/typeorm-sessions.repository";
import { ORGANIZATIONS_REPOSITORY } from "../organizations/organizations.repository";
import { TypeOrmOrganizationsRepository } from "../organizations/typeorm-organizations.repository";
import { SPORT_TERMS_REPOSITORY } from "../sports/sport-terms.repository";
import { TypeOrmSportTermsRepository } from "../sports/typeorm-sport-terms.repository";
import { SPORTS_REPOSITORY } from "../sports/sports.repository";
import { TypeOrmSportsRepository } from "../sports/typeorm-sports.repository";
import { TypeOrmUsersRepository } from "../users/typeorm-users.repository";
import { USERS_REPOSITORY } from "../users/users.repository";
import { PROFILES_REPOSITORY } from "../profiles/profiles.repository";
import { TypeOrmProfilesRepository } from "../profiles/typeorm-profiles.repository";
import { PUSH_TOKENS_REPOSITORY } from "../push/push-tokens.repository";
import { TypeOrmPushTokensRepository } from "../push/typeorm-push-tokens.repository";
import { TRANSACTION_RUNNER } from "./transaction-runner";
import { TypeOrmTransactionRunner } from "./typeorm-persistence";
import { commentsRepositoryProvider } from "../comments/comments.provider";
import { COMMENTS_REPOSITORY } from "../comments/comments.repository";
import { notificationsRepositoryProvider } from "../notifications/notifications.provider";
import { NOTIFICATIONS_REPOSITORY } from "../notifications/notifications.repository";
import {
  candidatesRepositoryProvider,
  feedbackRepositoryProvider,
  recommendationsRepositoryProvider,
} from "../recommendations/recommendations.provider";
import { FEEDBACK_REPOSITORY } from "../recommendations/feedback.repository";
import { RECOMMENDATIONS_REPOSITORY } from "../recommendations/recommendations.repository";
import { CANDIDATES_REPOSITORY } from "../recommendations/candidates.repository";

/**
 * Глобально предоставляет репозитории и `TransactionRunner` на TypeORM.
 * Модули предметной области зависят только от токенов, поэтому в тестах
 * этот модуль заменяется хранилищем в памяти.
 */
@Global()
@Module({
  providers: [
    {
      provide: EVENT_REMINDERS_REPOSITORY,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        new TypeOrmEventRemindersRepository(dataSource.manager),
    },
    {
      provide: SPECIAL_GROUPS_REPOSITORY,
      inject: [DataSource],
      useFactory: (ds: DataSource) =>
        new TypeOrmSpecialGroupsRepository(ds.manager),
    },
    {
      provide: POSTS_REPOSITORY,
      inject: [DataSource],
      useFactory: (ds: DataSource) => new TypeOrmPostsRepository(ds.manager),
    },
    {
      provide: SUBSCRIPTIONS_REPOSITORY,
      inject: [DataSource],
      useFactory: (ds: DataSource) =>
        new TypeOrmSubscriptionsRepository(ds.manager),
    },
    {
      provide: POST_MODERATION_REPOSITORY,
      inject: [DataSource],
      useFactory: (ds: DataSource) =>
        new TypeOrmPostModerationRepository(ds.manager),
    },
    {
      provide: AUTHORS_REPOSITORY,
      inject: [DataSource],
      useFactory: (ds: DataSource) => new TypeOrmAuthorsRepository(ds.manager),
    },

    {
      provide: INVITES_REPOSITORY,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        new TypeOrmInvitesRepository(dataSource.manager),
    },
    commentsRepositoryProvider,
    notificationsRepositoryProvider,
    {
      provide: USERS_REPOSITORY,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        new TypeOrmUsersRepository(dataSource.manager),
    },
    {
      provide: SPORT_TERMS_REPOSITORY,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        new TypeOrmSportTermsRepository(dataSource.manager),
    },
    {
      provide: SPORTS_REPOSITORY,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        new TypeOrmSportsRepository(dataSource.manager),
    },
    {
      provide: ORGANIZATIONS_REPOSITORY,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        new TypeOrmOrganizationsRepository(dataSource.manager),
    },
    {
      provide: SESSIONS_REPOSITORY,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        new TypeOrmSessionsRepository(dataSource.manager),
    },
    {
      provide: PUSH_TOKENS_REPOSITORY,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        new TypeOrmPushTokensRepository(dataSource.manager),
    },
    {
      provide: EVENTS_REPOSITORY,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        new TypeOrmEventsRepository(dataSource.manager),
    },
    {
      provide: PROFILES_REPOSITORY,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        new TypeOrmProfilesRepository(dataSource.manager),
    },
    {
      provide: TRANSACTION_RUNNER,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        new TypeOrmTransactionRunner(dataSource),
    },
    {
      provide: PARTICIPATIONS_REPOSITORY,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        new TypeOrmParticipationsRepository(dataSource.manager),
    },
    feedbackRepositoryProvider,
    recommendationsRepositoryProvider,
    candidatesRepositoryProvider,
  ],
  exports: [
    EVENT_REMINDERS_REPOSITORY,
    SPECIAL_GROUPS_REPOSITORY,
    POSTS_REPOSITORY,
    SUBSCRIPTIONS_REPOSITORY,
    POST_MODERATION_REPOSITORY,
    AUTHORS_REPOSITORY,
    INVITES_REPOSITORY,
    COMMENTS_REPOSITORY,
    NOTIFICATIONS_REPOSITORY,
    USERS_REPOSITORY,
    SPORTS_REPOSITORY,
    SPORT_TERMS_REPOSITORY,
    ORGANIZATIONS_REPOSITORY,
    SESSIONS_REPOSITORY,
    PUSH_TOKENS_REPOSITORY,
    TRANSACTION_RUNNER,
    EVENTS_REPOSITORY,
    PARTICIPATIONS_REPOSITORY,
    PROFILES_REPOSITORY,
    FEEDBACK_REPOSITORY,
    RECOMMENDATIONS_REPOSITORY,
    CANDIDATES_REPOSITORY,
  ],
})
export class PersistenceModule {}
