import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { infiniteQueryOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { shouldRetryRequest } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IEventCommentsPage } from '../model/types';

const EVENT_COMMENTS_PAGE_LIMIT = 20;

/** Загружает обсуждение, передавая токен для доступа организатора к неопубликованному событию. */
export const getEventComments = async (
  eventId: number,
  page: number,
  signal?: AbortSignal,
): Promise<IEventCommentsPage> => {
  const data = handleTanstackApiResponse(
    await authApiClient.GET('/api/v1/events/{id}/comments', {
      params: { path: { id: eventId }, query: { page, limit: EVENT_COMMENTS_PAGE_LIMIT } },
      signal,
    }),
  );
  return data as IEventCommentsPage;
};

/** Возвращает постраничную выдачу с обновлением открытого обсуждения каждые 30 секунд. */
export const getEventCommentsInfiniteQueryOptions = (eventId: number) =>
  infiniteQueryOptions({
    queryKey: [EQueryEnum.GetEventComments, eventId],
    queryFn: ({ pageParam, signal }) => getEventComments(eventId, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.page * lastPage.limit < lastPage.total ? lastPage.page + 1 : undefined),
    retry: shouldRetryRequest,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });
