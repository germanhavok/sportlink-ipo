import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { MutationObserverOptions, mutationOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { ICreateFeedback } from '../model/types';

export interface IPostEventFeedbackRequest {
  eventId: number;
  body: ICreateFeedback;
}

/** «Не подходит» с причиной (или оценка после мероприятия). Только для роли `user`. */
export const postEventFeedback = async ({ eventId, body }: IPostEventFeedbackRequest) => {
  const response = await authApiClient.POST('/api/v1/events/{id}/feedback', {
    params: { path: { id: eventId } },
    body,
  });
  return handleTanstackApiResponse(response);
};

export const getPostEventFeedbackMutationOptions = (
  additionalOptions?: Omit<
    MutationObserverOptions<Awaited<ReturnType<typeof postEventFeedback>>, Error, IPostEventFeedbackRequest>,
    'mutationKey' | 'mutationFn'
  >,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.PostEventFeedback],
    mutationFn: postEventFeedback,
    ...additionalOptions,
  });
