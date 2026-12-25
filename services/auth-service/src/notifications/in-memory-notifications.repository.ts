import { Page, pageOffset } from "../common/pagination";
import { Notification, NotificationType } from "./notification.entity";
import {
  NewNotification,
  NotificationFilter,
  NotificationsRepository,
} from "./notifications.repository";

export interface NotificationsStore {
  notifications: Notification[];
  notificationSequence: number;
}

/** Повторяет фильтры и идемпотентное прочтение PostgreSQL в тестовом хранилище. */
export class InMemoryNotificationsRepository implements NotificationsRepository {
  constructor(private readonly state: () => NotificationsStore) {}

  async createMany(notifications: NewNotification[]): Promise<void> {
    for (const data of notifications) {
      this.state().notifications.push({
        ...structuredClone(data),
        id: ++this.state().notificationSequence,
        readAt: null,
        dedupKey: null,
      } as Notification);
    }
  }

  async list(filter: NotificationFilter): Promise<Page<Notification>> {
    const items = this.state()
      .notifications.filter(
        (item) =>
          item.userId === filter.userId &&
          (!filter.unreadOnly || item.readAt === null),
      )
      .sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id,
      );
    return {
      items: structuredClone(
        items.slice(pageOffset(filter), pageOffset(filter) + filter.limit),
      ),
      total: items.length,
    };
  }

  async unreadCount(userId: number): Promise<number> {
    return this.state().notifications.filter(
      (item) => item.userId === userId && item.readAt === null,
    ).length;
  }

  async markRead(
    userId: number,
    ids: number[] | undefined,
    at: Date,
  ): Promise<void> {
    for (const item of this.state().notifications) {
      if (
        item.userId === userId &&
        item.readAt === null &&
        (ids === undefined || ids.includes(item.id))
      ) {
        item.readAt = new Date(at);
      }
    }
  }

  async existsForEvent(
    userId: number,
    type: NotificationType,
    eventId: number,
  ): Promise<boolean> {
    return this.state().notifications.some(
      (item) =>
        item.userId === userId &&
        item.type === type &&
        item.payload?.eventId === eventId,
    );
  }
}
