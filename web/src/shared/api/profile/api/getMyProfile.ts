import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { QueryObserverOptions, queryOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { shouldRetryRequest } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';

/** Профиль участника: радиус, удобное время, интересы, незаполненные шаги и заполненность. Только для роли `user`. */
export const getMyProfile = async () => {
  const response = await authApiClient.GET('/api/v1/me/profile');

  return handleTanstackApiResponse(response);
};

export const getMyProfileQueryOptions = (
  additionalOptions?: Omit<
    QueryObserverOptions<Awaited<ReturnType<typeof getMyProfile>>, Error>,
    'queryKey' | 'queryFn'
  >,
) =>
  queryOptions({
    queryKey: [EQueryEnum.GetMyProfile],
    queryFn: getMyProfile,
    retry: shouldRetryRequest,
    ...additionalOptions,
  });
