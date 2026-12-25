import { ECookiesEnum } from '@/shared/lib/constants/cookiesEnum';
import { getCookie } from 'cookies-next';
import { authApiClient, authApiClientNoAuth } from '../../client';
import { createApiError } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IPublicEventDetails } from '../model/details';

/** На сервере всегда `false`: SSR-запрос карточки гостевой, JWT подмешивается только в браузере. */
export const hasAccessTokenCookie = (): boolean => {
  if (typeof window === 'undefined') return false;
  const token = getCookie(ECookiesEnum.AccessToken);
  return typeof token === 'string' && token !== '';
};

const isEventDetails = (value: unknown): value is IPublicEventDetails =>
  typeof value === 'object' && value !== null && typeof (value as { id?: unknown }).id === 'number';

/**
 * Карточка мероприятия. 404 — не найдено, снято или удалено. В браузере с сессией уходит с JWT,
 * чтобы сервер вернул `privateInfo` и `myParticipation`; без сессии и на сервере — гостевой запрос.
 */
export const getEventDetails = async (id: number, signal?: AbortSignal): Promise<IPublicEventDetails> => {
  const client = hasAccessTokenCookie() ? authApiClient : authApiClientNoAuth;
  const data = handleTanstackApiResponse(await client.GET('/api/v1/events/{id}', { params: { path: { id } }, signal }));
  if (!isEventDetails(data)) {
    throw createApiError(502, undefined);
  }
  return data;
};
