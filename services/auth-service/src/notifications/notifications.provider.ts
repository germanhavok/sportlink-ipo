import { DataSource } from "typeorm";
import { NOTIFICATIONS_REPOSITORY } from "./notifications.repository";
import { TypeOrmNotificationsRepository } from "./typeorm-notifications.repository";

export const notificationsRepositoryProvider = {
  provide: NOTIFICATIONS_REPOSITORY,
  inject: [DataSource],
  useFactory: (dataSource: DataSource) =>
    new TypeOrmNotificationsRepository(dataSource.manager),
};
