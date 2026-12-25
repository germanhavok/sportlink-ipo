import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { queryOptions, type QueryObserverOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { shouldRetryRequest } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';

/** Загружает последние 20 уведомлений текущего аккаунта. */
export const getMyNotifications = async (signal?: AbortSignal) => {
  const response = await authApiClient.GET('/api/v1/me/notifications', {
    params: { query: { page: 1, limit: 20 } },
    signal,
  });
  return handleTanstackApiResponse(response);
};

/** Разделяет кэш уведомлений между аккаунтами; запрос включается при открытии панели. */
export const getMyNotificationsQueryOptions = (
  userId: number,
  additionalOptions?: Omit<
    QueryObserverOptions<Awaited<ReturnType<typeof getMyNotifications>>, Error>,
    'queryKey' | 'queryFn'
  >,
) =>
  queryOptions({
    queryKey: [EQueryEnum.GetMyNotifications, userId],
    queryFn: ({ signal }) => getMyNotifications(signal),
    retry: shouldRetryRequest,
    ...additionalOptions,
  });
