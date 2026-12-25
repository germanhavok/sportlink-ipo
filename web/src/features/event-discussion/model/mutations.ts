import type { IMe } from '@/shared/api/auth/model/types';
import { getDeleteEventCommentMutationOptions } from '@/shared/api/events/api/deleteEventComment';
import { getEventCommentsInfiniteQueryOptions } from '@/shared/api/events/api/getEventComments';
import { getPostEventCommentMutationOptions } from '@/shared/api/events/api/postEventComment';
import type { IEventComment } from '@/shared/api/events/model/types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  appendComment,
  canInsertOptimistically,
  createOptimisticId,
  findComment,
  type ICommentsCache,
  markCommentDeleted,
  removeComment,
  replaceComment,
} from './optimistic';

export interface ISendContext {
  /** `null`, если сообщение не показывалось до ответа сервера. */
  optimisticId: number | null;
}

/** Отправка вопроса или ответа: своё сообщение появляется сразу и откатывается, если сервер отказал. */
export const useSendComment = (eventId: number, me: IMe, organizerUserId?: number) => {
  const queryClient = useQueryClient();
  const queryKey = getEventCommentsInfiniteQueryOptions(eventId).queryKey;

  return useMutation({
    ...getPostEventCommentMutationOptions(),
    onMutate: async ({ body, parentId }): Promise<ISendContext> => {
      await queryClient.cancelQueries({ queryKey });
      const data = queryClient.getQueryData<ICommentsCache>(queryKey);
      if (!canInsertOptimistically(data, parentId ?? null)) {
        return { optimisticId: null };
      }
      const optimisticId = createOptimisticId();
      const optimistic: IEventComment = {
        id: optimisticId,
        eventId,
        parentId: parentId ?? null,
        author: { id: me.id, name: me.name },
        isOrganizer: organizerUserId !== undefined && organizerUserId === me.id,
        body,
        status: 'visible',
        createdAt: new Date().toISOString(),
      };
      queryClient.setQueryData<ICommentsCache>(queryKey, (old) => old && appendComment(old, optimistic));
      return { optimisticId };
    },
    onError: (_error, _variables, context) => {
      const optimisticId = (context as ISendContext | undefined)?.optimisticId;
      if (optimisticId == null) return;
      queryClient.setQueryData<ICommentsCache>(queryKey, (old) => old && removeComment(old, optimisticId));
    },
    onSuccess: (saved, _variables, context) => {
      const optimisticId = (context as ISendContext | undefined)?.optimisticId;
      if (optimisticId == null) return;
      queryClient.setQueryData<ICommentsCache>(queryKey, (old) => old && replaceComment(old, optimisticId, saved));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
};

interface IDeleteContext {
  previous: IEventComment | undefined;
}

/** Удаление своего сообщения: сразу превращается в заглушку «удалено автором», при ошибке возвращается как было. */
export const useDeleteComment = (eventId: number) => {
  const queryClient = useQueryClient();
  const queryKey = getEventCommentsInfiniteQueryOptions(eventId).queryKey;

  return useMutation({
    ...getDeleteEventCommentMutationOptions(),
    onMutate: async ({ commentId }): Promise<IDeleteContext> => {
      await queryClient.cancelQueries({ queryKey });
      const data = queryClient.getQueryData<ICommentsCache>(queryKey);
      const previous = data && findComment(data, commentId);
      queryClient.setQueryData<ICommentsCache>(queryKey, (old) => old && markCommentDeleted(old, commentId));
      return { previous };
    },
    onError: (_error, { commentId }, context) => {
      const previous = (context as IDeleteContext | undefined)?.previous;
      if (!previous) return;
      queryClient.setQueryData<ICommentsCache>(queryKey, (old) => old && replaceComment(old, commentId, previous));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
};
