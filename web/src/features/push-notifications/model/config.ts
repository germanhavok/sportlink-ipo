import { env } from '@/shared/lib/env';
import type { FirebaseOptions } from 'firebase/app';

export interface IPushConfig {
  firebase: FirebaseOptions;
  /** Публичный VAPID-ключ веб-пушей из настроек Cloud Messaging проекта Firebase. */
  vapidKey: string;
}

/** Настройки FCM из окружения или `null`, если хотя бы одна переменная не задана (пуши отключены). */
export const getPushConfig = (): IPushConfig | null => {
  const apiKey = env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const authDomain = env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN;
  const projectId = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const messagingSenderId = env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID;
  const appId = env.NEXT_PUBLIC_FIREBASE_APP_ID;
  const vapidKey = env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;

  if (!apiKey || !authDomain || !projectId || !messagingSenderId || !appId || !vapidKey) {
    return null;
  }

  return { firebase: { apiKey, authDomain, projectId, messagingSenderId, appId }, vapidKey };
};
