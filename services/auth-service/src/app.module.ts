import { SpecialGroupsModule } from "./special-groups/special-groups.module";
import { SocialModule } from "./social/social.module";
import { PostsModule } from "./posts/posts.module";
import { SubscriptionsModule } from "./subscriptions/subscriptions.module";
import { PostModerationModule } from "./post-moderation/post-moderation.module";
import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { resolve } from "node:path";
import { AdminModule } from "./admin/admin.module";
import { AppController } from "./app.controller";
import { AuthModule } from "./auth/auth.module";
import { buildPostgresOptions } from "./config/database.options";
import { HealthModule } from "./health/health.module";
import { OrganizationsModule } from "./organizations/organizations.module";
import { PersistenceModule } from "./persistence/persistence.module";
import { SportsModule } from "./sports/sports.module";
import { EventsModule } from "./events/events.module";
import { CommentsModule } from "./comments/comments.module";
import { ProfilesModule } from "./profiles/profiles.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { RecommendationsModule } from "./recommendations/recommendations.module";
import { PublicProfilesModule } from "./public-profiles/public-profiles.module";

import { EventRemindersModule } from "./event-reminders/event-reminders.module";
import { InvitesModule } from "./invites/invites.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: resolve(__dirname, "../.env"),
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        buildPostgresOptions((name) => config.get<string>(name)),
    }),
    PersistenceModule,
    SocialModule,
    PostsModule,
    SubscriptionsModule,
    PostModerationModule,
    AuthModule,
    SportsModule,
    SpecialGroupsModule,
    EventsModule,
    OrganizationsModule,
    AdminModule,
    HealthModule,
    CommentsModule,
    ProfilesModule,
    NotificationsModule,
    InvitesModule,
    RecommendationsModule,
    PublicProfilesModule,
    EventRemindersModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
