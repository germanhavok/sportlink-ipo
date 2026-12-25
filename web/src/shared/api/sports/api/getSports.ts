import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { QueryObserverOptions, queryOptions } from '@tanstack/react-query';
import { authApiClientNoAuth } from '../../client';
import { shouldRetryRequest } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';

const SPORTS_STALE_TIME_MS = 5 * 60 * 1000;

/** Справочник видов спорта (сортировка на бэкенде: системные первыми, затем по названию). */
export const getSports = async (search?: string) => {
  const response = await authApiClientNoAuth.GET('/api/v1/sports', {
    params: { query: search ? { search } : {} },
  });

  return handleTanstackApiResponse(response);
};

export const getSportsQueryOptions = (
  search?: string,
  additionalOptions?: Omit<QueryObserverOptions<Awaited<ReturnType<typeof getSports>>, Error>, 'queryKey' | 'queryFn'>,
) =>
  queryOptions({
    queryKey: [EQueryEnum.GetSports, search ?? ''],
    queryFn: () => getSports(search),
    staleTime: SPORTS_STALE_TIME_MS,
    retry: shouldRetryRequest,
    ...additionalOptions,
  });
