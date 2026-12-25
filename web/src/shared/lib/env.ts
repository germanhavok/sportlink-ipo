import { createEnv } from '@t3-oss/env-nextjs';
import { z } from 'zod';

export const env = createEnv({
  server: {
    NEXT_PROACTIVE_SERVER_REFRESH_SECONDS_THRESHOLD: z.coerce.number().optional(),
  },
  client: {
    NEXT_PUBLIC_PROACTIVE_CLIENT_REFRESH_SECONDS_THRESHOLD: z.coerce.number().optional(),
    NEXT_PUBLIC_BACKEND_BASE_URL: z.url(),
    NEXT_PUBLIC_CONTENT_BASE_URL: z.url(),
    NEXT_PUBLIC_WEBSITE_URL: z.url(),
    NEXT_PUBLIC_MAX_REFRESH_ATTEMPTS: z.coerce.number().min(1),
    NEXT_PUBLIC_YANDEX_MAPS_API_KEY: z.string().min(1).optional(),
    // Ключ HTTP Геокодера; без него геокодер пробует ключ карт
    NEXT_PUBLIC_YANDEX_GEOCODER_API_KEY: z.string().min(1).optional(),
    // Web-пуши (FCM): без любой из переменных пуши на сайте отключены
    NEXT_PUBLIC_FIREBASE_API_KEY: z.string().min(1).optional(),
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: z.string().min(1).optional(),
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: z.string().min(1).optional(),
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: z.string().min(1).optional(),
    NEXT_PUBLIC_FIREBASE_APP_ID: z.string().min(1).optional(),
    NEXT_PUBLIC_FIREBASE_VAPID_KEY: z.string().min(1).optional(),
  },
  experimental__runtimeEnv: {
    NEXT_PUBLIC_PROACTIVE_CLIENT_REFRESH_SECONDS_THRESHOLD:
      process.env.NEXT_PUBLIC_PROACTIVE_CLIENT_REFRESH_SECONDS_THRESHOLD,
    NEXT_PUBLIC_BACKEND_BASE_URL: process.env.NEXT_PUBLIC_BACKEND_BASE_URL,
    NEXT_PUBLIC_CONTENT_BASE_URL: process.env.NEXT_PUBLIC_CONTENT_BASE_URL,
    NEXT_PUBLIC_WEBSITE_URL: process.env.NEXT_PUBLIC_WEBSITE_URL,
    NEXT_PUBLIC_MAX_REFRESH_ATTEMPTS: process.env.NEXT_PUBLIC_MAX_REFRESH_ATTEMPTS,
    NEXT_PUBLIC_YANDEX_MAPS_API_KEY: process.env.NEXT_PUBLIC_YANDEX_MAPS_API_KEY,
    NEXT_PUBLIC_YANDEX_GEOCODER_API_KEY: process.env.NEXT_PUBLIC_YANDEX_GEOCODER_API_KEY,
    NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    NEXT_PUBLIC_FIREBASE_VAPID_KEY: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
  },
});
