import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { queryOptions } from '@tanstack/react-query';
import { authApiClientNoAuth } from '../../client';
import { createApiError, shouldRetryRequest } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IInvitePreview } from '../model/types';

/**
 * Публичное превью ссылки (`GET /invites/{token}`). Неизвестный токен (404) — `null`, а не ошибка:
 * страница показывает понятное состояние «ссылка не найдена», а SSR-префетч не падает.
 */
export const getInvite = async (token: string, signal?: AbortSignal): Promise<IInvitePreview | null> => {
  const response = await authApiClientNoAuth.GET('/api/v1/invites/{token}', { params: { path: { token } }, signal });
  if (response.response.status === 404) {
    return null;
  }
  const data = handleTanstackApiResponse(response);
  if (typeof data !== 'object' || data === null || typeof data.event?.id !== 'number') {
    throw createApiError(502, undefined);
  }
  return data;
};

export const getInviteQueryOptions = (token: string | undefined) =>
  queryOptions({
    queryKey: [EQueryEnum.GetInvite, token],
    queryFn: ({ signal }) => {
      if (token === undefined) throw new Error('Не указан токен приглашения');
      return getInvite(token, signal);
    },
    enabled: token !== undefined,
    retry: shouldRetryRequest,
  });
