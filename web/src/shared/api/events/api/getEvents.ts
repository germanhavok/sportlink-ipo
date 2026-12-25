import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { queryOptions, skipToken } from '@tanstack/react-query';
import { authApiClientNoAuth } from '../../client';
import { shouldRetryRequest } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IEventsPeriod, IEventsPeriodQuery, IGetEventsQuery } from '../model/types';

const PERIOD_PAGE_LIMIT = 100;

/** Загружает страницу публичной выдачи; сигнал отменяет устаревший запрос при смене фильтров. */
export const getEvents = async (query: IGetEventsQuery, signal?: AbortSignal) =>
  handleTanstackApiResponse(await authApiClientNoAuth.GET('/api/v1/events', { params: { query }, signal }));

export const getEventsQueryOptions = (query: IGetEventsQuery) =>
  queryOptions({
    queryKey: [EQueryEnum.GetPublicEvents, query],
    queryFn: ({ signal }) => getEvents(query, signal),
    retry: shouldRetryRequest,
  });

/** Загружает страницы периода до общего числа из первого ответа; отменяет запросы через переданный сигнал. */
export const getEventsForPeriod = async (query: IEventsPeriodQuery, signal?: AbortSignal): Promise<IEventsPeriod> => {
  const items: IEventsPeriod['items'] = [];
  let total = 0;
  let pageCount = 1;
  for (let page = 1; page <= pageCount; page += 1) {
    const result = await getEvents(
      { ...query, search: query.search || undefined, page, limit: PERIOD_PAGE_LIMIT },
      signal,
    );
    items.push(...result.items);
    total = result.total;
    if (page === 1) pageCount = Math.ceil(total / PERIOD_PAGE_LIMIT);
    if (result.items.length < PERIOD_PAGE_LIMIT || items.length >= total) break;
  }
  return { items, total, isTruncated: items.length < total };
};

export const getEventsForPeriodQueryOptions = (query: IEventsPeriodQuery | null) =>
  queryOptions({
    queryKey: [EQueryEnum.GetEventsForPeriod, query],
    queryFn: query ? ({ signal }) => getEventsForPeriod(query, signal) : skipToken,
    enabled: query !== null,
    retry: shouldRetryRequest,
  });
