/** Признак уведомлений сайта: по нему service worker отличает их от чужих при клике. */
export const PUSH_NOTIFICATION_SOURCE = 'sportlink-push';

/** Иконка уведомления: PNG, т. к. SVG поддерживают не все браузеры. */
export const PUSH_NOTIFICATION_ICON = '/apple-icon.png';

/** Данные data-only сообщения FCM, которые отправляет бэкенд (все значения — строки). */
export interface IPushPayload {
  id: string;
  type: string;
  title: string;
  body: string;
  /** Относительный путь сайта, куда ведёт клик. */
  link: string;
}

export interface IPushNotificationData {
  source: typeof PUSH_NOTIFICATION_SOURCE;
  link: string;
}

const readString = (data: Record<string, unknown>, key: string) => {
  const value = data[key];
  return typeof value === 'string' ? value : '';
};

/**
 * Оставляет только относительный путь сайта: внешняя ссылка или `//host` в пуше
 * не должны уводить пользователя с сайта. Иначе ведёт на главную.
 */
export const toSafePushLink = (link: string) => (/^\/(?![/\\])/.test(link) ? link : '/');

/** Разбирает `data` сообщения FCM; без заголовка или id сообщение не показывается. */
export const parsePushPayload = (data: Record<string, unknown> | undefined): IPushPayload | null => {
  if (!data) {
    return null;
  }

  const payload = {
    id: readString(data, 'id'),
    type: readString(data, 'type'),
    title: readString(data, 'title'),
    body: readString(data, 'body'),
    link: toSafePushLink(readString(data, 'link')),
  };

  return payload.id && payload.title ? payload : null;
};

/**
 * Параметры системного уведомления. `tag` = id сообщения: если пуш пришёл в несколько открытых вкладок,
 * браузер покажет его один раз.
 */
export const buildPushNotificationOptions = (payload: IPushPayload): NotificationOptions => ({
  body: payload.body,
  tag: payload.id,
  icon: PUSH_NOTIFICATION_ICON,
  data: { source: PUSH_NOTIFICATION_SOURCE, link: payload.link } satisfies IPushNotificationData,
});
