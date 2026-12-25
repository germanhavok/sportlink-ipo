import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { QueryObserverOptions, queryOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { shouldRetryRequest } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IGetEventCandidatesQuery } from '../model/types';

/**
 * Подходящие люди для недостающих мест (E3), только автору мероприятия. Без `roleCode` — по всем
 * недостающим ролям, с `teamId` — только для этой команды. Пустой массив, если запись закрыта,
 * мест нет или вид спорта — свой вариант.
 */
export const getEventCandidates = async (eventId: number, query: IGetEventCandidatesQuery, signal?: AbortSignal) => {
  const response = await authApiClient.GET('/api/v1/events/{id}/candidates', {
    params: { path: { id: eventId }, query },
    signal,
  });
  return handleTanstackApiResponse(response);
};

export const getEventCandidatesQueryOptions = (
  eventId: number,
  query: IGetEventCandidatesQuery,
  additionalOptions?: Omit<
    QueryObserverOptions<Awaited<ReturnType<typeof getEventCandidates>>, Error>,
    'queryKey' | 'queryFn'
  >,
) =>
  queryOptions({
    queryKey: [EQueryEnum.GetEventCandidates, eventId, query],
    queryFn: ({ signal }) => getEventCandidates(eventId, query, signal),
    retry: shouldRetryRequest,
    ...additionalOptions,
  });
