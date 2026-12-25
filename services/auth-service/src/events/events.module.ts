import { SpecialGroupsModule } from "../special-groups/special-groups.module";
import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { EventsController } from "./events.controller";
import { EventsService } from "./events.service";
import { AdminEventsController } from "../admin/events/admin-events.controller";
import { AdminEventsService } from "../admin/events/admin-events.service";
import { ParticipationsModule } from "../participations/participations.module";
import { NotificationsModule } from "../notifications/notifications.module";

/** Подключает мероприятия к существующим PostgreSQL, JWT и справочнику спорта. */
@Module({
  imports: [
    SpecialGroupsModule,
    AuthModule,
    ParticipationsModule,
    NotificationsModule,
  ],
  controllers: [EventsController, AdminEventsController],
  providers: [EventsService, AdminEventsService],
})
export class EventsModule {}
