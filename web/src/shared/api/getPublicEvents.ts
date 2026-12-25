import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { QueryObserverOptions, queryOptions } from '@tanstack/react-query';
import type { IAuthServicePaths } from './authServiceSchemas';
import { shouldRetryRequest } from './errors';
import { getEvents } from './events/api/getEvents';

export type IGetPublicEventsParams = NonNullable<IAuthServicePaths['/api/v1/events']['get']['parameters']['query']>;

/** Одна страница опубликованных мероприятий с фильтрами публичной выдачи. */
export const getPublicEvents = getEvents;

export const getPublicEventsQueryOptions = (
  params: IGetPublicEventsParams,
  additionalOptions?: Omit<
    QueryObserverOptions<Awaited<ReturnType<typeof getPublicEvents>>, Error>,
    'queryKey' | 'queryFn'
  >,
) =>
  queryOptions({
    queryKey: [EQueryEnum.GetPublicEvents, params],
    queryFn: ({ signal }) => getPublicEvents(params, signal),
    retry: shouldRetryRequest,
    ...additionalOptions,
  });
