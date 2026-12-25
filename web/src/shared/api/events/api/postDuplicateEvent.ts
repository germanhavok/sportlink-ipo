import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { mutationOptions, type MutationObserverOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { components } from '../../schema/auth-service';

export type IDuplicateEventBody = components['schemas']['DuplicateEventDto'];

export interface IPostDuplicateEventRequest {
  id: number;
  body: IDuplicateEventBody;
}

/** Публикует копию своего мероприятия с новой датой без записей и обсуждения. */
export const postDuplicateEvent = async ({ id, body }: IPostDuplicateEventRequest) => {
  const response = await authApiClient.POST('/api/v1/events/{id}/duplicate', { params: { path: { id } }, body });
  return handleTanstackApiResponse(response);
};

export const getPostDuplicateEventMutationOptions = (
  additionalOptions?: Omit<
    MutationObserverOptions<Awaited<ReturnType<typeof postDuplicateEvent>>, Error, IPostDuplicateEventRequest>,
    'mutationKey' | 'mutationFn'
  >,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.DuplicateEvent],
    mutationFn: postDuplicateEvent,
    retry: false,
    ...additionalOptions,
  });
