import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { MutationObserverOptions, mutationOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';

export interface IDeleteEventCommentVariables {
  eventId: number;
  commentId: number;
}

/** Автор удаляет своё сообщение (`DELETE /events/{id}/comments/{commentId}`, 204). */
export const deleteEventComment = async ({ eventId, commentId }: IDeleteEventCommentVariables): Promise<void> => {
  const response = await authApiClient.DELETE('/api/v1/events/{id}/comments/{commentId}', {
    params: { path: { id: eventId, commentId } },
  });
  handleTanstackApiResponse(response);
};

export const getDeleteEventCommentMutationOptions = (
  additionalOptions?: Omit<
    MutationObserverOptions<void, Error, IDeleteEventCommentVariables>,
    'mutationKey' | 'mutationFn'
  >,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.DeleteEventComment],
    mutationFn: deleteEventComment,
    ...additionalOptions,
  });
