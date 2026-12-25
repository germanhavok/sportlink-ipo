import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { queryOptions } from '@tanstack/react-query';
import { authApiClientNoAuth } from '../../client';
import { shouldRetryRequest } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';

/** Читает публичную карточку; сервер скрывает непубличные мероприятия ответом 404. */
export const getEvent = async (id: number, signal?: AbortSignal) =>
  handleTanstackApiResponse(await authApiClientNoAuth.GET('/api/v1/events/{id}', { params: { path: { id } }, signal }));

export const getEventQueryOptions = (id: number | undefined) =>
  queryOptions({
    queryKey: [EQueryEnum.GetPublicEvent, id],
    queryFn: ({ signal }) => {
      if (id === undefined) throw new Error('Не указан идентификатор мероприятия');
      return getEvent(id, signal);
    },
    enabled: id !== undefined,
    retry: shouldRetryRequest,
  });
