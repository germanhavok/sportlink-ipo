import { NotificationType } from "./notification.entity";

interface NotificationTextContext {
  eventTitle: string;
  reason?: string | null;
  startsAt?: string;
  location?: string;
  /** Для `event_moderated`: мероприятие удалено, а не снято с публикации. */
  removed?: boolean;
}

/**
 * Собирает короткий текст уведомления без приватной информации мероприятия.
 * Для напоминаний использует относительный срок и публичное место без часов и минут.
 *
 * @throws Error Если для напоминания не переданы время начала или место
 */
export function notificationText(
  type: NotificationType,
  context: NotificationTextContext,
): { title: string; body: string } {
  const event = `«${context.eventTitle}»`;
  const reason = context.reason ? `: ${context.reason}` : "";
  if (
    type === NotificationType.EventReminder24h ||
    type === NotificationType.EventReminder1h
  ) {
    if (!context.startsAt || !context.location) {
      throw new Error("Напоминанию нужны время начала и место");
    }
    const start = type === NotificationType.EventReminder24h ? "завтра" : "через час";
    return {
      title:
        type === NotificationType.EventReminder24h
          ? "Мероприятие завтра"
          : "Мероприятие через час",
      body: `Мероприятие ${event} начнётся ${start}. Место: ${context.location}`,
    };
  }
  const texts: Record<
    Exclude<
      NotificationType,
      NotificationType.EventReminder24h | NotificationType.EventReminder1h
    >,
    { title: string; body: string }
  > = {
    public_profile_approved: {
      title: "Карточка одобрена",
      body: "Ваш публичный профиль одобрен для блока участников сообщества",
    },
    public_profile_hidden: {
      title: "Карточка скрыта",
      body: `Ваша карточка скрыта из блока участников сообщества${reason}`,
    },
    post_published: {
      title: "Новый пост",
      body: `${context.eventTitle} опубликовал(а) новый пост`,
    },
    post_hidden: {
      title: "Ваш пост скрыт",
      body: `Модератор скрыл ваш пост${reason}`,
    },
    application_received: {
      title: "Новая заявка",
      body: `На мероприятие ${event} поступила заявка`,
    },
    participation_confirmed: {
      title: "Вы записаны",
      body: `Вашу заявку на ${event} приняли`,
    },
    participation_rejected: {
      title: "Заявка отклонена",
      body: `Вашу заявку на ${event} отклонили${reason}`,
    },
    participation_removed: {
      title: "Вы исключены",
      body: `Организатор исключил вас из ${event}${reason}`,
    },
    event_changed: {
      title: "Мероприятие изменено",
      body: `Условия мероприятия ${event} изменились`,
    },
    event_cancelled: {
      title: "Мероприятие отменено",
      body: `Мероприятие ${event} отменено организатором${reason}`,
    },
    event_moderated: context.removed
      ? {
          title: "Мероприятие удалено",
          body: `Мероприятие ${event} удалено модератором${reason}`,
        }
      : {
          title: "Мероприятие снято",
          body: `Мероприятие ${event} снято модератором${reason}`,
        },
    comment_reply: {
      title: "Вам ответили",
      body: `Вам ответили в обсуждении мероприятия ${event}`,
    },
    invitation_received: {
      title: "Вас приглашают",
      body: `Вас приглашают на мероприятие ${event}`,
    },
    waitlist_promoted: {
      title: "Место освободилось",
      body: `Вы записаны на мероприятие ${event} из листа ожидания`,
    },
    event_edited_by_moderator: {
      title: "Мероприятие изменено модератором",
      body: `Модератор изменил мероприятие ${event}${reason}`,
    },
  };
  return texts[type];
}
