import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { PushModule } from "../push/push.module";
import { NotificationsController } from "./notifications.controller";
import { NOTIFICATIONS_PORT } from "./notifications.port";
import { NotificationsService } from "./notifications.service";

/** Подключает API, пуш-рассылку и единый порт уведомлений для источников событий. */
@Module({
  imports: [AuthModule, PushModule],
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    { provide: NOTIFICATIONS_PORT, useExisting: NotificationsService },
  ],
  exports: [NOTIFICATIONS_PORT],
})
export class NotificationsModule {}
