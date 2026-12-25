import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { PostModerationController } from "./post-moderation.controller";
import { PostModerationService } from "./post-moderation.service";

@Module({
  imports: [AuthModule, NotificationsModule],
  controllers: [PostModerationController],
  providers: [PostModerationService],
})
export class PostModerationModule {}
