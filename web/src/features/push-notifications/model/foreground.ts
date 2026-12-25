import { getPushMessaging } from './messaging';
import { buildPushNotificationOptions, type IPushPayload, parsePushPayload } from './payload';

/**
 * Принимает пуши в открытой видимой вкладке: Firebase передаёт их сюда вместо service worker.
 * Показывает такое же системное уведомление, как в фоне, и сообщает о пуше `onPush`.
 *
 * @returns функция отписки
 */
export const subscribeToForegroundPush = async (onPush: (payload: IPushPayload) => void): Promise<() => void> => {
  const push = await getPushMessaging();
  if (!push) {
    return () => {};
  }

  const { onMessage } = await import('firebase/messaging');

  return onMessage(push.messaging, (message) => {
    const payload = parsePushPayload(message.data);
    if (!payload) {
      return;
    }

    push.registration
      .showNotification(payload.title, buildPushNotificationOptions(payload))
      .catch((error: unknown) => console.error('Не удалось показать пуш-уведомление', error));
    onPush(payload);
  });
};
