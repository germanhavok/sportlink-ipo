import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { QueryObserverOptions, queryOptions } from '@tanstack/react-query';
import { authApiClientNoAuth } from '../../client';
import { shouldRetryRequest } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';

/**
 * Свои варианты видов спорта (`GET /custom-sports`). `id` — это id строки `sports`
 * с `isAdminDefined = false`, не отдельная сущность.
 */
export const getCustomSports = async (search?: string) => {
  const response = await authApiClientNoAuth.GET('/api/v1/custom-sports', {
    params: { query: search ? { search } : {} },
  });

  return handleTanstackApiResponse(response);
};

export const getCustomSportsQueryOptions = (
  search?: string,
  additionalOptions?: Omit<
    QueryObserverOptions<Awaited<ReturnType<typeof getCustomSports>>, Error>,
    'queryKey' | 'queryFn'
  >,
) =>
  queryOptions({
    queryKey: [EQueryEnum.GetCustomSports, search ?? ''],
    queryFn: () => getCustomSports(search),
    retry: shouldRetryRequest,
    ...additionalOptions,
  });
