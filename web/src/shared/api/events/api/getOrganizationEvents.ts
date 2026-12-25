import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { infiniteQueryOptions } from '@tanstack/react-query';
import { shouldRetryRequest } from '../../errors';
import type { IEventsScope, IListedEvent } from '../model/types';
import { getEvents } from './getEvents';

const ORGANIZATION_EVENTS_PAGE_LIMIT = 6;

export interface IOrganizationEventsPage {
  items: IListedEvent[];
  total: number;
  page: number;
  limit: number;
}

/** Одна страница мероприятий организации: предстоящие по умолчанию, архив — `scope=past`. */
const getOrganizationEvents = async (
  organizationId: number,
  scope: IEventsScope,
  page: number,
  signal?: AbortSignal,
): Promise<IOrganizationEventsPage> =>
  getEvents({ organizationId, scope, page, limit: ORGANIZATION_EVENTS_PAGE_LIMIT }, signal);

/** Постраничная выдача для «Показать ещё»; архив запрашивается, только когда блок архива смонтирован. */
export const getOrganizationEventsQueryOptions = (organizationId: number, scope: IEventsScope) =>
  infiniteQueryOptions({
    queryKey: [EQueryEnum.GetOrganizationEvents, organizationId, scope],
    queryFn: ({ pageParam, signal }) => getOrganizationEvents(organizationId, scope, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.page * lastPage.limit < lastPage.total ? lastPage.page + 1 : undefined),
    retry: shouldRetryRequest,
  });
