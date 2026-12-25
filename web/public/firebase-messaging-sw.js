/**
 * Service worker веб-пушей (FCM). Регистрируется из `src/features/push-notifications/model/messaging.ts`
 * с конфигом Firebase в параметре `config`. Пуши приходят data-only: когда видимой вкладки сайта нет,
 * уведомление показывает этот файл; в видимой вкладке пуш получает `onMessage` страницы.
 * Разбор данных повторяет `src/features/push-notifications/model/payload.ts` — меняйте их вместе.
 * Версия SDK совпадает с версией пакета `firebase` в package.json.
 */
importScripts(
  'https://www.gstatic.com/firebasejs/12.19.0/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/12.19.0/firebase-messaging-compat.js',
);

const PUSH_NOTIFICATION_SOURCE = 'sportlink-push';
const PUSH_NOTIFICATION_ICON = '/apple-icon.png';

const toSafePushLink = (link) => (typeof link === 'string' && /^\/(?![/\\])/.test(link) ? link : '/');

const readFirebaseConfig = () => {
  try {
    return JSON.parse(new URL(self.location.href).searchParams.get('config') || 'null');
  } catch {
    return null;
  }
};

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', (event) => {
  const data = event.notification.data;
  if (!data || data.source !== PUSH_NOTIFICATION_SOURCE) {
    return;
  }

  event.notification.close();
  const url = new URL(toSafePushLink(data.link), self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const sameUrlWindow = windows.find((client) => client.url === url);
      return sameUrlWindow ? sameUrlWindow.focus() : self.clients.openWindow(url);
    }),
  );
});

const firebaseConfig = readFirebaseConfig();

if (firebaseConfig) {
  firebase.initializeApp(firebaseConfig);

  firebase.messaging().onBackgroundMessage((message) => {
    const data = message.data || {};
    if (!data.id || !data.title) {
      return;
    }

    return self.registration.showNotification(data.title, {
      body: data.body || '',
      tag: data.id,
      icon: PUSH_NOTIFICATION_ICON,
      data: { source: PUSH_NOTIFICATION_SOURCE, link: toSafePushLink(data.link) },
    });
  });
}
