import { queryOptions } from '@tanstack/react-query';
import { shouldRetryRequest } from '../errors';
import { handleTanstackApiResponse } from '../handleResponse';

import { authApiClientNoAuth } from '../client';
import type { components } from '../schema/auth-service';

export type ISpecialGroupDto = components['schemas']['SpecialGroupDto'];
export type IEventSpecialGroupFields = Pick<components['schemas']['EventDto'], 'specialGroupId' | 'specialGroup'>;

/** Public dictionary contains only groups available for new selections. */
export async function getSpecialGroups(signal?: AbortSignal): Promise<ISpecialGroupDto[]> {
  return handleTanstackApiResponse(await authApiClientNoAuth.GET('/api/v1/special-groups', { signal }));
}

export const getSpecialGroupsQueryOptions = () =>
  queryOptions({
    queryKey: ['special-groups'],
    queryFn: ({ signal }) => getSpecialGroups(signal),
    staleTime: 5 * 60 * 1000,
    retry: shouldRetryRequest,
  });
