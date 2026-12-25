import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { QueryObserverOptions, queryOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { shouldRetryRequest } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';

/** Профиль организации текущего аккаунта (только role=organization, иначе 403). Только на клиенте. */
export const getMyOrganization = async () => {
  const response = await authApiClient.GET('/api/v1/organizations/me');

  return handleTanstackApiResponse(response);
};

export const getMyOrganizationQueryOptions = (
  additionalOptions?: Omit<
    QueryObserverOptions<Awaited<ReturnType<typeof getMyOrganization>>, Error>,
    'queryKey' | 'queryFn'
  >,
) =>
  queryOptions({
    queryKey: [EQueryEnum.GetMyOrganization],
    queryFn: getMyOrganization,
    retry: shouldRetryRequest,
    ...additionalOptions,
  });
