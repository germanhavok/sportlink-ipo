import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { QueryObserverOptions, queryOptions } from '@tanstack/react-query';
import { authApiClientNoAuth } from '../../client';
import { shouldRetryRequest } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';

/** Публичная страница организации. 404 — организация не найдена или ещё не одобрена. */
export const getPublicOrganization = async (id: number) => {
  const response = await authApiClientNoAuth.GET('/api/v1/organizations/{id}', {
    params: { path: { id } },
  });

  return handleTanstackApiResponse(response);
};

export const getPublicOrganizationQueryOptions = (
  id: number,
  additionalOptions?: Omit<
    QueryObserverOptions<Awaited<ReturnType<typeof getPublicOrganization>>, Error>,
    'queryKey' | 'queryFn'
  >,
) =>
  queryOptions({
    queryKey: [EQueryEnum.GetPublicOrganization, id],
    queryFn: () => getPublicOrganization(id),
    retry: shouldRetryRequest,
    ...additionalOptions,
  });
