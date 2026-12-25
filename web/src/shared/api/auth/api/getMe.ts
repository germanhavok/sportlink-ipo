import { ECookiesEnum } from '@/shared/lib/constants/cookiesEnum';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { QueryObserverOptions, queryOptions } from '@tanstack/react-query';
import { getCookie } from 'cookies-next';
import { authApiClient } from '../../client';
import { shouldRetryRequest } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IMe } from '../model/types';

/**
 * Текущий аккаунт или `null` для гостя. Без access-токена запрос не отправляется; 401 (сессия не найдена,
 * рефреш не помог) тоже трактуется как гость. Выполняется только на клиенте: на сервере куки
 * в `authMiddleware` не читаются, поэтому серверный префетч этого запроса не делаем.
 */
export const getMe = async (): Promise<IMe | null> => {
  const accessToken = await getCookie(ECookiesEnum.AccessToken);
  if (!accessToken) {
    return null;
  }

  const response = await authApiClient.GET('/api/v1/me');
  if (response.response.status === 401) {
    return null;
  }

  return handleTanstackApiResponse(response);
};

export const getMeQueryOptions = (
  additionalOptions?: Omit<QueryObserverOptions<Awaited<ReturnType<typeof getMe>>, Error>, 'queryKey' | 'queryFn'>,
) =>
  queryOptions({
    queryKey: [EQueryEnum.GetMe],
    queryFn: getMe,
    retry: shouldRetryRequest,
    ...additionalOptions,
  });
