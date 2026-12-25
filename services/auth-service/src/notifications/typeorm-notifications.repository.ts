import { EntityManager, In, IsNull } from "typeorm";
import { Page, pageOffset } from "../common/pagination";
import { Notification, NotificationType } from "./notification.entity";
import {
  NewNotification,
  NotificationFilter,
  NotificationsRepository,
} from "./notifications.repository";

/** Ограничивает чтение и обновление уведомлений их владельцем. */
export class TypeOrmNotificationsRepository implements NotificationsRepository {
  constructor(private readonly manager: EntityManager) {}

  async createMany(notifications: NewNotification[]): Promise<void> {
    if (notifications.length)
      await this.manager.getRepository(Notification).save(notifications);
  }

  async list(filter: NotificationFilter): Promise<Page<Notification>> {
    const [items, total] = await this.manager
      .getRepository(Notification)
      .findAndCount({
        where: {
          userId: filter.userId,
          ...(filter.unreadOnly ? { readAt: IsNull() } : {}),
        },
        order: { createdAt: "DESC", id: "DESC" },
        skip: pageOffset(filter),
        take: filter.limit,
      });
    return { items, total };
  }

  unreadCount(userId: number): Promise<number> {
    return this.manager
      .getRepository(Notification)
      .countBy({ userId, readAt: IsNull() });
  }

  async markRead(
    userId: number,
    ids: number[] | undefined,
    at: Date,
  ): Promise<void> {
    if (ids?.length === 0) return;
    await this.manager
      .getRepository(Notification)
      .update(
        { userId, readAt: IsNull(), ...(ids ? { id: In(ids) } : {}) },
        { readAt: at },
      );
  }

  existsForEvent(
    userId: number,
    type: NotificationType,
    eventId: number,
  ): Promise<boolean> {
    return this.manager
      .getRepository(Notification)
      .createQueryBuilder("notification")
      .where("notification.user_id = :userId", { userId })
      .andWhere("notification.type = :type", { type })
      .andWhere("notification.payload ->> 'eventId' = :eventId", {
        eventId: String(eventId),
      })
      .getExists();
  }
}
