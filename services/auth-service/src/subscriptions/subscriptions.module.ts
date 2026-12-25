import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { SocialModule } from "../social/social.module";
import { SubscriptionsController } from "./subscriptions.controller";
import { SubscriptionsService } from "./subscriptions.service";

@Module({
  imports: [AuthModule, SocialModule],
  controllers: [SubscriptionsController],
  providers: [SubscriptionsService],
})
export class SubscriptionsModule {}
