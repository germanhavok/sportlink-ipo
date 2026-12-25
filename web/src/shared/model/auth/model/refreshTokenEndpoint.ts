import { refreshToken } from '@/shared/api/refresh-token/api/refreshToken';
import { ECookiesEnum } from '@/shared/lib/constants/cookiesEnum';
import { RequestCookies } from 'next/dist/compiled/@edge-runtime/cookies';
import { ReadonlyRequestCookies } from 'next/dist/server/web/spec-extension/adapters/request-cookies';

export interface IRefreshedTokenPair {
  accessToken: string;
  refreshToken: string;
}

/**
 * Напрямую обменивает refresh_token на новую пару токенов у бэкенда — без блокировок и
 * дедупликации параллельных запросов: бэкенд разрешает повторный рефреш уже использованных
 * токенов, поэтому single-flight lock (Redis/InMemory) не нужен.
 */
export const refreshTokenEndpoint = async (
  cookies: ReadonlyRequestCookies | RequestCookies,
): Promise<IRefreshedTokenPair | null> => {
  const refreshTokenValue = cookies.get(ECookiesEnum.RefreshToken)?.value;
  if (!refreshTokenValue) {
    return null;
  }

  try {
    const result = await refreshToken({ refreshToken: refreshTokenValue });
    if (!result.response.ok || !result.data) {
      return null;
    }

    return { accessToken: result.data.access_token, refreshToken: result.data.refresh_token };
  } catch {
    return null;
  }
};
