import { env } from '@/shared/lib/env';
import { getSafeExternalUrl } from '@/shared/lib/url';
import { queryOptions } from '@tanstack/react-query';
import { authApiClient, authApiClientNoAuth } from '../client';
import { shouldRetryRequest } from '../errors';
import { handleTanstackApiResponse } from '../handleResponse';
import type { IUpdatePublicProfile } from './types';

export const MY_PUBLIC_PROFILE_QUERY_KEY = 'my-public-profile';
export const PUBLIC_PROFILE_QUERY_KEY = 'public-profile';
export const FEATURED_PEOPLE_QUERY_KEY = 'featured-people';

/** Загружает только публичную проекцию человека; сервер скрывает закрытые страницы ответом 404. */
export const getPublicProfile = async (userId: number, viewerId: number | null = null, signal?: AbortSignal) =>
  handleTanstackApiResponse(
    await (viewerId === null ? authApiClientNoAuth : authApiClient).GET('/api/v1/public-profiles/{userId}', {
      params: { path: { userId } },
      signal,
      cache: 'no-store',
    }),
  );

/** Разделяет кэш публичных страниц между гостем и аккаунтами и всегда проверяет актуальную видимость. */
export const getPublicProfileQueryOptions = (userId: number, viewerId: number | null | undefined) =>
  queryOptions({
    queryKey: [PUBLIC_PROFILE_QUERY_KEY, viewerId === undefined ? 'loading' : viewerId, userId],
    queryFn: ({ signal }) => getPublicProfile(userId, viewerId ?? null, signal),
    enabled: viewerId !== undefined,
    staleTime: 0,
    gcTime: 0,
    retry: shouldRetryRequest,
  });

/** Загружает настройки публикации только для владельца текущей сессии. */
export const getMyPublicProfileQueryOptions = (userId: number) =>
  queryOptions({
    queryKey: [MY_PUBLIC_PROFILE_QUERY_KEY, userId],
    queryFn: async ({ signal }) =>
      handleTanstackApiResponse(await authApiClient.GET('/api/v1/me/public-profile', { signal, cache: 'no-store' })),
    retry: shouldRetryRequest,
    gcTime: 0,
  });

/** Сохраняет независимые согласия и текст публичной страницы через обычный механизм обновления сессии. */
export const updateMyPublicProfile = async (body: IUpdatePublicProfile) =>
  handleTanstackApiResponse(await authApiClient.PUT('/api/v1/me/public-profile', { body }));

/** Отправляет фотографию и подтверждённое прошедшее мероприятие в multipart без ручного Content-Type. */
export const uploadPublicProfilePhoto = async (file: File, eventId: number) =>
  handleTanstackApiResponse(
    await authApiClient.PUT('/api/v1/me/public-profile/photo', {
      body: { file: file.name, eventId },
      bodySerializer: () => {
        const form = new FormData();
        form.set('file', file);
        form.set('eventId', String(eventId));
        return form;
      },
    }),
  );

/** Удаляет фотографию публичной страницы владельца. */
export const deletePublicProfilePhoto = async () =>
  handleTanstackApiResponse(await authApiClient.DELETE('/api/v1/me/public-profile/photo'));

/** Загружает реальные истории; ключ и клиент зависят от зрителя, чтобы персональная подборка не переходила другому аккаунту. */
export const getFeaturedPeopleQueryOptions = (viewerId: number | null | undefined) =>
  queryOptions({
    queryKey: [FEATURED_PEOPLE_QUERY_KEY, viewerId === undefined ? 'loading' : viewerId],
    queryFn: async ({ signal }) =>
      handleTanstackApiResponse(
        await (viewerId === null ? authApiClientNoAuth : authApiClient).GET('/api/v1/featured-people', {
          params: { query: { limit: 3 } },
          signal,
          cache: 'no-store',
        }),
      ),
    enabled: viewerId !== undefined,
    staleTime: 0,
    gcTime: 0,
    retry: shouldRetryRequest,
  });

/** Разрешает адрес фото относительно auth-service и пропускает только безопасные HTTP(S)-ссылки. */
export const resolvePublicProfilePhotoUrl = (value: string | null): string | null => {
  if (!value) return null;
  try {
    return getSafeExternalUrl(new URL(value, env.NEXT_PUBLIC_BACKEND_BASE_URL).toString());
  } catch {
    return null;
  }
};
