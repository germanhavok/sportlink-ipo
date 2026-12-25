import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { parsePositiveIntId } from '@/shared/lib/parsePositiveIntId';
import { QueryObserverOptions, queryOptions } from '@tanstack/react-query';
import { authApiClientNoAuth } from '../../client';
import { shouldRetryRequest } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';

const SPORT_STALE_TIME_MS = 5 * 60 * 1000;

/** id вида спорта из сегмента URL или `null`, если это не целое положительное число. */
export const parseSportId = parsePositiveIntId;

/** Вид спорта из справочника. 404 — такого вида спорта нет. */
export const getSport = async (id: number) => {
  const response = await authApiClientNoAuth.GET('/api/v1/sports/{id}', {
    params: { path: { id } },
  });

  return handleTanstackApiResponse(response);
};

export const getSportQueryOptions = (
  id: number,
  additionalOptions?: Omit<QueryObserverOptions<Awaited<ReturnType<typeof getSport>>, Error>, 'queryKey' | 'queryFn'>,
) =>
  queryOptions({
    queryKey: [EQueryEnum.GetSport, id],
    queryFn: () => getSport(id),
    staleTime: SPORT_STALE_TIME_MS,
    retry: shouldRetryRequest,
    ...additionalOptions,
  });
