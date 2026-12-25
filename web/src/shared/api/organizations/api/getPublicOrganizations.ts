import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { QueryObserverOptions, queryOptions } from '@tanstack/react-query';
import { authApiClientNoAuth } from '../../client';
import { shouldRetryRequest } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IGetPublicOrganizationsParams } from '../model/types';

/** Список одобренных организаций с поиском по названию и пагинацией. */
export const getPublicOrganizations = async (params: IGetPublicOrganizationsParams) => {
  const response = await authApiClientNoAuth.GET('/api/v1/organizations', {
    params: { query: params },
  });

  return handleTanstackApiResponse(response);
};

export const getPublicOrganizationsQueryOptions = (
  params: IGetPublicOrganizationsParams,
  additionalOptions?: Omit<
    QueryObserverOptions<Awaited<ReturnType<typeof getPublicOrganizations>>, Error>,
    'queryKey' | 'queryFn'
  >,
) =>
  queryOptions({
    queryKey: [EQueryEnum.GetPublicOrganizations, params],
    queryFn: () => getPublicOrganizations(params),
    retry: shouldRetryRequest,
    ...additionalOptions,
  });
