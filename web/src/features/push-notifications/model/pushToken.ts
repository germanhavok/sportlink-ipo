import { deleteMyPushToken } from '@/shared/api/push/api/deleteMyPushToken';
import { getMyPushToken } from '@/shared/api/push/api/getMyPushToken';
import { registerMyPushToken } from '@/shared/api/push/api/registerMyPushToken';
import { getPushMessaging, isPushApiAvailable } from './messaging';

/** Сколько ждать отписки браузера от FCM при выходе, прежде чем уйти со страницы. */
const DISABLE_ON_LOGOUT_TIMEOUT_MS = 3_000;

export interface ISyncPushTokenOptions {
  /** Спросить разрешение на уведомления, если пользователь ещё не отвечал. */
  requestPermission: boolean;
}

/**
 * Проверяет, что у текущей сессии зарегистрирован актуальный пуш-токен этого браузера, и регистрирует его,
 * если нет. Если уведомления запрещены, отключает пуши для сессии на бэкенде.
 */
export const syncPushToken = async ({ requestPermission }: ISyncPushTokenOptions): Promise<void> => {
  if (!isPushApiAvailable()) {
    return;
  }

  let permission = Notification.permission;
  if (permission === 'default' && requestPermission) {
    permission = await Notification.requestPermission();
  }

  if (permission !== 'granted') {
    if (permission === 'denied') {
      const { token } = await getMyPushToken();
      if (token) {
        await deleteMyPushToken();
      }
    }
    return;
  }

  const push = await getPushMessaging();
  if (!push) {
    return;
  }

  const { getToken } = await import('firebase/messaging');
  const [token, registered] = await Promise.all([
    getToken(push.messaging, { vapidKey: push.vapidKey, serviceWorkerRegistration: push.registration }),
    getMyPushToken(),
  ]);

  if (token && registered.token !== token) {
    await registerMyPushToken({ token });
  }
};

/**
 * Отписывает браузер от FCM при выходе, чтобы следующий вход получил новый токен. Привязку токена к сессии
 * бэкенд снимает сам при `POST /logout`. Не бросает и не ждёт дольше `DISABLE_ON_LOGOUT_TIMEOUT_MS`.
 */
export const disablePushOnThisDevice = async (): Promise<void> => {
  if (!isPushApiAvailable() || Notification.permission !== 'granted') {
    return;
  }

  const unsubscribe = async () => {
    const push = await getPushMessaging();
    if (!push) {
      return;
    }
    const { deleteToken } = await import('firebase/messaging');
    await deleteToken(push.messaging);
  };

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      unsubscribe(),
      new Promise<void>((resolve) => {
        timeoutId = setTimeout(resolve, DISABLE_ON_LOGOUT_TIMEOUT_MS);
      }),
    ]);
  } catch (error) {
    console.error('Не удалось отписать браузер от пуш-уведомлений', error);
  } finally {
    clearTimeout(timeoutId);
  }
};
