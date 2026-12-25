import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { parsePositiveIntId } from '@/shared/lib/parsePositiveIntId';
import { QueryObserverOptions, queryOptions } from '@tanstack/react-query';
import { shouldRetryRequest } from './errors';
import { getEventDetails, hasAccessTokenCookie } from './events/api/getEventDetails';
import { getEventParticipants } from './events/api/getEventParticipants';

export type { IPublicEventDetails, IPublicParticipant } from './events/model/details';

/** id мероприятия из сегмента URL или `null`, если это не целое положительное число. */
export const parseEventId = parsePositiveIntId;

/** Публичная карточка мероприятия. 404 — мероприятие не найдено, снято или удалено. */
export const getPublicEvent = getEventDetails;

export const getPublicEventQueryOptions = (
  id: number,
  additionalOptions?: Omit<
    QueryObserverOptions<Awaited<ReturnType<typeof getPublicEvent>>, Error>,
    'queryKey' | 'queryFn'
  >,
) =>
  queryOptions({
    // Третий элемент отделяет полную карточку от записи getEventQueryOptions (календарь): у них разные форма и клиент.
    // Префикс [GetPublicEvent, id] по-прежнему сбрасывает обе при invalidateQueries
    queryKey: [EQueryEnum.GetPublicEvent, id, 'details'],
    queryFn: ({ signal }) => getPublicEvent(id, signal),
    retry: shouldRetryRequest,
    staleTime: 0,
    refetchInterval: 15_000,
    // SSR-карточка гостевая: зрителю с сессией её нужно перечитать с JWT ради privateInfo и myParticipation
    refetchOnMount: () => (hasAccessTokenCookie() ? 'always' : true),
    ...additionalOptions,
  });

export const getEventParticipantsQueryOptions = (
  id: number,
  additionalOptions?: Omit<
    QueryObserverOptions<Awaited<ReturnType<typeof getEventParticipants>>, Error>,
    'queryKey' | 'queryFn'
  >,
) =>
  queryOptions({
    queryKey: [EQueryEnum.GetEventParticipants, id],
    queryFn: ({ signal }) => getEventParticipants(id, signal),
    retry: shouldRetryRequest,
    staleTime: 0,
    refetchInterval: 15_000,
    ...additionalOptions,
  });
