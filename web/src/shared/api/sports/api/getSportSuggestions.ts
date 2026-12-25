import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { QueryObserverOptions, queryOptions } from '@tanstack/react-query';
import { authApiClientNoAuth } from '../../client';
import { shouldRetryRequest } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';

/** До 5 похожих официальных видов спорта: подстрока и опечатки (`GET /sports/suggest`). */
export const getSportSuggestions = async (q: string) => {
  const response = await authApiClientNoAuth.GET('/api/v1/sports/suggest', {
    params: { query: { q } },
  });

  return handleTanstackApiResponse(response);
};

export const getSportSuggestionsQueryOptions = (
  q: string,
  additionalOptions?: Omit<
    QueryObserverOptions<Awaited<ReturnType<typeof getSportSuggestions>>, Error>,
    'queryKey' | 'queryFn'
  >,
) =>
  queryOptions({
    queryKey: [EQueryEnum.GetSportSuggestions, q],
    queryFn: () => getSportSuggestions(q),
    retry: shouldRetryRequest,
    ...additionalOptions,
  });
