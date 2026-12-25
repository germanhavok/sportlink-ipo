import type { Messaging } from 'firebase/messaging';
import { getPushConfig } from './config';

/** Путь service worker пушей (файл лежит в `public/`). */
export const PUSH_SERVICE_WORKER_URL = '/firebase-messaging-sw.js';

/**
 * Отдельный scope, как у Firebase по умолчанию: service worker только принимает пуши
 * и не перехватывает навигацию страниц сайта.
 */
export const PUSH_SERVICE_WORKER_SCOPE = '/firebase-cloud-messaging-push-scope';

export interface IPushMessaging {
  messaging: Messaging;
  registration: ServiceWorkerRegistration;
  vapidKey: string;
}

let pushMessagingPromise: Promise<IPushMessaging | null> | undefined;

/** Браузер умеет веб-пуши: есть Notification API, service worker и PushManager. */
export const isPushApiAvailable = () =>
  typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;

const createPushMessaging = async (): Promise<IPushMessaging | null> => {
  const config = getPushConfig();
  if (!config || !isPushApiAvailable()) {
    return null;
  }

  const [{ getApp, getApps, initializeApp }, { getMessaging, isSupported }] = await Promise.all([
    import('firebase/app'),
    import('firebase/messaging'),
  ]);
  if (!(await isSupported())) {
    return null;
  }

  // Конфиг передаётся в service worker через URL: файл в `public/` не видит переменные окружения.
  const registration = await navigator.serviceWorker.register(
    `${PUSH_SERVICE_WORKER_URL}?config=${encodeURIComponent(JSON.stringify(config.firebase))}`,
    { scope: PUSH_SERVICE_WORKER_SCOPE },
  );
  const app = getApps().length > 0 ? getApp() : initializeApp(config.firebase);

  return { messaging: getMessaging(app), registration, vapidKey: config.vapidKey };
};

/**
 * Лениво инициализирует Firebase Messaging и регистрирует service worker пушей (один раз на вкладку).
 * `null` — пуши не настроены или браузер их не поддерживает. При ошибке следующая попытка начнётся заново.
 */
export const getPushMessaging = (): Promise<IPushMessaging | null> => {
  pushMessagingPromise ??= createPushMessaging().catch((error: unknown) => {
    pushMessagingPromise = undefined;
    throw error;
  });

  return pushMessagingPromise;
};
