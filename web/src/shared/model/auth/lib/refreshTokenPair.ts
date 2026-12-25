import { apiClientWebsite } from '@/shared/api/client';
import { handleInternalApiResponse } from '@/shared/api/handleResponse';
import { IRefreshedTokenPair, refreshTokenEndpoint } from '../model/refreshTokenEndpoint';

export interface IRefreshTokenPairProps {
  onSuccess: (tokens: IRefreshedTokenPair) => Promise<Response | void> | Response | void;
  onError: () => Promise<Response | void> | Response | void;
}

const refreshOnServer = async (): Promise<IRefreshedTokenPair | null> => {
  const { cookies } = await import('next/headers');
  return refreshTokenEndpoint(await cookies());
};

const refreshOnClient = async (): Promise<IRefreshedTokenPair | null> => {
  try {
    const response = await apiClientWebsite.PUT('/api/v1/refresh-token', {});
    const { data } = handleInternalApiResponse<IRefreshedTokenPair, unknown>(response);
    return data ?? null;
  } catch {
    return null;
  }
};

/**
 * Единая точка входа для рефреша пары токенов — без CookieProvider и без facade-абстракций.
 * На сервере (Server Component/route handler) обменивает refresh_token напрямую, in-process.
 * На клиенте — стучится в собственный /api/v1/refresh-token, который сам проставляет куки
 * в своём ответе (браузер применит Set-Cookie автоматически).
 */
export const refreshTokenPair = async ({ onSuccess, onError }: IRefreshTokenPairProps) => {
  const tokens = typeof window === 'undefined' ? await refreshOnServer() : await refreshOnClient();
  return tokens ? await onSuccess(tokens) : await onError();
};
