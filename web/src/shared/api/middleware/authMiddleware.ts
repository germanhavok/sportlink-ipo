import { refreshTokenPair } from '@/shared/model/auth';
import { getCookie } from 'cookies-next';
import { jwtDecode } from 'jwt-decode';
import { redirect } from 'next/navigation';
import { Middleware } from 'openapi-fetch';
import { ECookiesEnum } from '../../lib/constants/cookiesEnum';
import { env } from '../../lib/env';
import { REFRESH_TOKEN_ENDPOINT } from '../refresh-token/api/refreshToken';

const logout = () => {
  if (typeof window === 'undefined') {
    redirect('/api/v1/panic-logout');
  } else {
    window.location.href = '/api/v1/panic-logout';
  }
};

const withOnRequestHook = (refreshTokens: boolean) => async (request: Request) => {
  let accessToken = await getCookie(ECookiesEnum.AccessToken);
  if (typeof window !== 'undefined' && refreshTokens && env.NEXT_PUBLIC_PROACTIVE_CLIENT_REFRESH_SECONDS_THRESHOLD) {
    try {
      const accessTokenJwt = jwtDecode(accessToken?.toString() ?? '');
      if (
        accessTokenJwt.exp !== undefined &&
        accessTokenJwt.exp - Date.now() / 1000 < env.NEXT_PUBLIC_PROACTIVE_CLIENT_REFRESH_SECONDS_THRESHOLD
      ) {
        await refreshTokenPair({
          onSuccess: (tokens) => {
            accessToken = tokens.accessToken;
          },
          onError: () => {
            logout();
          },
        });
      }
    } catch {}
  }

  let hasHeader;
  try {
    hasHeader = new Headers(request.headers).has('Authorization');
  } catch {
    hasHeader = false;
  }

  if (accessToken && !hasHeader) {
    request.headers.set('Authorization', `Bearer ${accessToken}`);
  }
};

const onResponseHook = async (request: Request, response: Response, attempts = 1): Promise<Response | void> => {
  if (response.status === 401) {
    const accessToken = await getCookie(ECookiesEnum.AccessToken);
    if (!accessToken) {
      return response;
    }

    if (request.url.endsWith(REFRESH_TOKEN_ENDPOINT) || attempts > env.NEXT_PUBLIC_MAX_REFRESH_ATTEMPTS) {
      logout();
    } else {
      return await refreshTokenPair({
        onSuccess: async () => {
          const newRequest = new Request(request);
          newRequest.headers.delete('Authorization');
          await withOnRequestHook(false)(newRequest);
          return await onResponseHook(request, await fetch(newRequest), attempts + 1);
        },
        onError: () => {
          logout();
          return response;
        },
      });
    }
  }

  return response;
};

export const authMiddleware: Middleware = {
  async onRequest({ request }) {
    await withOnRequestHook(true)(request);
  },
  onResponse({ request, response }) {
    return onResponseHook(request, response);
  },
};
