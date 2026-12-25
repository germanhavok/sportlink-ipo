import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { queryOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { shouldRetryRequest } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IInvite } from '../model/types';

/** Ссылки мероприятия (`GET /events/{id}/invites`); доступно автору, остальным — 403/404. */
export const getEventInvites = async (eventId: number, signal?: AbortSignal): Promise<IInvite[]> =>
  handleTanstackApiResponse(
    await authApiClient.GET('/api/v1/events/{id}/invites', { params: { path: { id: eventId } }, signal }),
  );

/** Список приватный, но принадлежит мероприятию: чужому аккаунту сервер ответит 403, поэтому ключ — только `eventId`. */
export const getEventInvitesQueryOptions = (eventId: number | undefined) =>
  queryOptions({
    queryKey: [EQueryEnum.GetEventInvites, eventId],
    queryFn: ({ signal }) => {
      if (eventId === undefined) throw new Error('Не указан идентификатор мероприятия');
      return getEventInvites(eventId, signal);
    },
    enabled: eventId !== undefined,
    retry: shouldRetryRequest,
  });
