import type { ITokenPair } from '@/shared/api/auth/model/types';
import { apiClientWebsite } from '@/shared/api/client';
import { baseCookieOptions } from '@/shared/lib/baseCookieOptions';
import { ECookiesEnum } from '@/shared/lib/constants/cookiesEnum';
import { setCookie } from 'cookies-next';

export const PERSIST_TOKENS_ERROR_MESSAGE = 'Не удалось завершить вход. Обновите страницу и войдите ещё раз.';

/**
 * Сохраняет пару токенов после входа или регистрации (только на клиенте):
 * access — обычная кука через `cookies-next`, refresh — httpOnly-кука через `/api/v1/set-cookie`.
 */
export const persistTokenPair = async (tokens: ITokenPair) => {
  setCookie(ECookiesEnum.AccessToken, tokens.access_token, baseCookieOptions);

  const { response } = await apiClientWebsite.POST('/api/v1/set-cookie', {
    body: { refreshToken: tokens.refresh_token },
  });

  if (!response.ok) {
    throw new Error(PERSIST_TOKENS_ERROR_MESSAGE);
  }
};
