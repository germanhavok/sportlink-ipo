import { Page, PageRequest } from "../common/pagination";
import { Notification, NotificationType } from "./notification.entity";

export type NewNotification = Pick<
  Notification,
  "userId" | "type" | "title" | "body" | "link" | "payload" | "createdAt"
>;
export interface NotificationFilter extends PageRequest {
  userId: number;
  unreadOnly: boolean;
}
export interface NotificationsRepository {
  createMany(notifications: NewNotification[]): Promise<void>;
  list(filter: NotificationFilter): Promise<Page<Notification>>;
  unreadCount(userId: number): Promise<number>;
  markRead(userId: number, ids: number[] | undefined, at: Date): Promise<void>;
  /** Есть ли у пользователя уведомление этого типа о мероприятии (`payload.eventId`). */
  existsForEvent(
    userId: number,
    type: NotificationType,
    eventId: number,
  ): Promise<boolean>;
}
export const NOTIFICATIONS_REPOSITORY = Symbol("NOTIFICATIONS_REPOSITORY");
