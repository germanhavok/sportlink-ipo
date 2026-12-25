import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { MutationObserverOptions, mutationOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { ICreateEventCommentBody, IEventComment } from '../model/types';

export interface IPostEventCommentVariables extends ICreateEventCommentBody {
  eventId: number;
}

/** Вопрос под мероприятием или ответ (`parentId`) — `POST /events/{id}/comments`; нужен JWT. */
export const postEventComment = async ({ eventId, body, parentId }: IPostEventCommentVariables) => {
  const response = await authApiClient.POST('/api/v1/events/{id}/comments', {
    params: { path: { id: eventId } },
    body: { body, ...(parentId === undefined ? {} : { parentId }) },
  });
  return handleTanstackApiResponse(response) as IEventComment;
};

export const getPostEventCommentMutationOptions = (
  additionalOptions?: Omit<
    MutationObserverOptions<IEventComment, Error, IPostEventCommentVariables>,
    'mutationKey' | 'mutationFn'
  >,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.PostEventComment],
    mutationFn: postEventComment,
    ...additionalOptions,
  });
