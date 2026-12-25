import { Module } from "@nestjs/common";
import { EventRemindersService } from "./event-reminders.service";
import { EventRemindersWorker } from "./event-reminders.worker";

/** Подключает lifecycle worker только к основному приложению, не к HTTP fixtures. */
@Module({ providers: [EventRemindersService, EventRemindersWorker] })
export class EventRemindersModule {}
