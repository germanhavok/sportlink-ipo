import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { queryOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { shouldRetryRequest } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';

/** Запрашивает число непрочитанных уведомлений текущего аккаунта. */
export const getUnreadNotificationsCount = async (signal?: AbortSignal) => {
  const response = await authApiClient.GET('/api/v1/me/notifications/unread-count', { signal });
  return handleTanstackApiResponse(response);
};

/** Обновляет счётчик каждые 30 секунд, приостанавливая опрос в скрытой вкладке. */
export const getUnreadNotificationsCountQueryOptions = (userId: number) =>
  queryOptions({
    queryKey: [EQueryEnum.GetUnreadNotificationsCount, userId],
    queryFn: ({ signal }) => getUnreadNotificationsCount(signal),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    retry: shouldRetryRequest,
  });
