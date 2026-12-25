import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { mutationOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { components } from '../../schema/auth-service';

export interface IPostDuplicateEventSeriesRequest {
  id: number;
  body: components['schemas']['DuplicateEventSeriesDto'];
}

/** Публикует пакет копий атомарно; один requestId возвращает тот же результат при повторной отправке. */
export const postDuplicateEventSeries = async ({ id, body }: IPostDuplicateEventSeriesRequest) => {
  const response = await authApiClient.POST('/api/v1/events/{id}/duplicate-series', {
    params: { path: { id } },
    body,
  });
  return handleTanstackApiResponse(response);
};

export const getPostDuplicateEventSeriesMutationOptions = () =>
  mutationOptions({
    mutationKey: [EMutationEnum.DuplicateEvent],
    mutationFn: postDuplicateEventSeries,
    retry: false,
  });
