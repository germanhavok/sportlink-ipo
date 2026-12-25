import { ActivityEvent } from "../events/activity-event.entity";
import { EventStatus } from "../events/activity-format";
import { ParticipationStatus } from "../participations/participation-status.enum";
import { TransactionalRepositories } from "../persistence/transaction-runner";
import { NotificationType } from "./notification.entity";
import { notificationText } from "./notification-texts";
import { NotificationsPort } from "./notifications.port";

/** Уведомляет подтверждённых и ожидающих участников всех страниц в транзакции действия. */
export async function notifyEventParticipants(
  tx: TransactionalRepositories,
  notifications: NotificationsPort,
  event: ActivityEvent,
  type:
    | NotificationType.EventChanged
    | NotificationType.EventCancelled
    | NotificationType.EventModerated
    | NotificationType.EventEditedByModerator,
  excludedUserIds: number[],
): Promise<void> {
  for (const status of [
    ParticipationStatus.Confirmed,
    ParticipationStatus.Pending,
  ]) {
    let page = 1;
    while (true) {
      const recipients = await tx.participations.list({
        eventId: event.id,
        status,
        page,
        limit: 100,
      });
      const userIds = recipients.items
        .map((participation) => participation.userId)
        .filter((id) => !excludedUserIds.includes(id));
      if (userIds.length)
        await notifications.notify(tx, {
          userIds,
          type,
          ...notificationText(type, {
            eventTitle: event.title,
            removed: event.status === EventStatus.Deleted,
            reason:
              type === NotificationType.EventModerated
                ? event.moderationReason
                : event.cancelReason,
          }),
          link: `/events/${event.id}`,
          payload: { eventId: event.id },
        });
      if (page * 100 >= recipients.total) break;
      page += 1;
    }
  }
}
