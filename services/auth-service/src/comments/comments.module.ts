import { Module } from "@nestjs/common";
import { NotificationsModule } from "../notifications/notifications.module";
import { AuthModule } from "../auth/auth.module";
import { EventsModule } from "../events/events.module";
import { CommentsController } from "./comments.controller";
import { CommentsService } from "./comments.service";

/** Подключает обсуждение к аутентификации, мероприятиям и глобальному хранилищу. */
@Module({
  imports: [AuthModule, EventsModule, NotificationsModule],
  controllers: [CommentsController],
  providers: [CommentsService],
})
export class CommentsModule {}
