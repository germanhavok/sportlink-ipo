import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { queryOptions } from '@tanstack/react-query';
import { authApiClient, authApiClientNoAuth } from '../../client';
import { shouldRetryRequest } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IGetRecommendedEventsQuery } from '../model/types';

/**
 * Персональная выдача (с JWT) или холодный старт (`asGuest`): «подходит новичкам», рядом, скоро.
 * Без `lat/lng` сервер считает расстояние от центра Москвы.
 */
export const getRecommendedEvents = async (
  query: IGetRecommendedEventsQuery,
  asGuest: boolean,
  signal?: AbortSignal,
) => {
  const client = asGuest ? authApiClientNoAuth : authApiClient;
  return handleTanstackApiResponse(await client.GET('/api/v1/recommendations/events', { params: { query }, signal }));
};

export const getRecommendedEventsQueryOptions = (query: IGetRecommendedEventsQuery, asGuest: boolean) =>
  queryOptions({
    queryKey: [EQueryEnum.GetRecommendedEvents, asGuest ? 'guest' : 'personal', query],
    queryFn: ({ signal }) => getRecommendedEvents(query, asGuest, signal),
    retry: shouldRetryRequest,
  });
