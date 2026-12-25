import createClient from 'openapi-fetch';
import { env } from '../lib/env';
import type { IAuthServicePaths } from './authServiceSchemas';
import { authMiddleware } from './middleware/authMiddleware';

export const apiClientWebsite = createClient<any>();

/** auth-service: запросы с access-токеном (автоматический рефреш и обработка 401 через `authMiddleware`). */
export const authApiClient = createClient<IAuthServicePaths>({
  baseUrl: env.NEXT_PUBLIC_BACKEND_BASE_URL,
});

/** auth-service: публичные запросы (регистрация, вход, справочники, публичные страницы). */
export const authApiClientNoAuth = createClient<IAuthServicePaths>({
  baseUrl: env.NEXT_PUBLIC_BACKEND_BASE_URL,
});

authApiClient.use(authMiddleware);
