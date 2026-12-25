import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { authApiClient, authApiClientNoAuth } from './client';
import { createApiError } from './errors';

import { handleTanstackApiResponse } from './handleResponse';
import type { components } from './schema/auth-service';

type ICreateEvent = components['schemas']['CreateEventDto'];
type IEvent = components['schemas']['EventDto'];

/** Формат участия с допустимыми режимами записи и обязательными полями формы. */
export type IActivityFormatMeta = components['schemas']['ActivityFormatDto'];

/** Правка личного мероприятия: сервер принимает только переданные поля. */
export type IUpdateEvent = components['schemas']['UpdateEventDto'];

/**
 * Приватный запрос своих мероприятий. Генератор помечает `page` и `limit` обязательными из-за значений
 * по умолчанию в схеме, хотя бэкенд подставляет их сам, поэтому в запросе они необязательны.
 */
export type IOwnEventsQuery = Omit<components['schemas']['OwnEventsQueryDto'], 'page' | 'limit'> & {
  page?: number;
  limit?: number;
};

/** Страница выдачи мероприятий с общим количеством и фактическими `page`/`limit`. */
export type IEventPage = components['schemas']['EventPageDto'];

const OWN_EVENTS_PAGE = { page: 1, limit: 100 } as const;

export const versionHeader = (version: number) => ({ 'If-Match': `"${version}"` });

/**
 * Ключи кеша личных мероприятий. Список и карточка лежат под общим префиксом `all`,
 * поэтому `invalidateQueries({ queryKey: eventKeys.all })` сбрасывает оба после записи.
 * Приватная выдача привязана к аккаунту: потребитель добавляет идентификатор в ключ
 * (`[...eventKeys.list(query), me.id]`), чтобы данные одного пользователя не показывались другому.
 */
export const eventKeys = {
  all: [EQueryEnum.GetOwnEvents] as const,
  list: (query?: IOwnEventsQuery) => [...eventKeys.all, 'list', query ?? null] as const,
  detail: (id: number) => [...eventKeys.all, 'detail', id] as const,
};

/** Загружает справочник форматов участия вместе с разрешёнными режимами записи. */
export async function getActivityFormats(signal?: AbortSignal): Promise<IActivityFormatMeta[]> {
  const response = await authApiClientNoAuth.GET('/api/v1/activity-formats', { signal });
  return handleTanstackApiResponse<IActivityFormatMeta[]>(response);
}

/**
 * Создаёт черновик личного мероприятия. Автора бэкенд берёт из сессии, поэтому в теле передаются
 * только поля формы; возвращается карточка с начальной версией для последующих правок.
 */
export async function createEvent(input: ICreateEvent): Promise<IEvent> {
  const response = await authApiClient.POST('/api/v1/events', { body: input });
  return handleTanstackApiResponse<IEvent>(response);
}

/**
 * Читает свои мероприятия, включая черновики и снятые с публикации. Авторизованный POST, потому что
 * приватная выдача недоступна GET-запросом; без `query` возвращает первую страницу максимального размера.
 */
export async function getOwnEvents(query?: IOwnEventsQuery, signal?: AbortSignal): Promise<IEventPage> {
  const response = await authApiClient.POST('/api/v1/events/query-own', {
    body: { ...OWN_EVENTS_PAGE, ...query },
    signal,
  });
  return handleTanstackApiResponse<IEventPage>(response);
}

/**
 * Возвращает своё мероприятие по `id` через фильтр приватной выдачи. У бэкенда нет отдельного
 * приватного GET, а фильтр ограничен текущим пользователем. Отсутствующая или чужая запись даёт
 * `ApiError` со статусом 404, не раскрывая существование чужих черновиков.
 */
export async function getOwnEvent(id: number, signal?: AbortSignal): Promise<IEvent> {
  const response = await authApiClient.POST('/api/v1/events/query-own', {
    body: { ...OWN_EVENTS_PAGE, page: 1, limit: 1, id },
    signal,
  });
  const page = handleTanstackApiResponse<IEventPage>(response);
  const event = page.items[0];
  if (!event) {
    throw createApiError(404, { statusCode: 404, message: 'Мероприятие не найдено' });
  }
  return event;
}

/**
 * Сохраняет правки с проверкой версии: `version` — версия загруженной карточки. При `412` запись на
 * сервере новее и перезаписывать её нельзя — потребитель перечитывает мероприятие и повторяет правку.
 */
export async function updateEvent(id: number, version: number, input: IUpdateEvent): Promise<IEvent> {
  const response = await authApiClient.PATCH('/api/v1/events/{id}', {
    params: { path: { id }, header: versionHeader(version) },
    body: input,
  });
  return handleTanstackApiResponse<IEvent>(response);
}

export { getEvent as getPublicEvent } from './events/api/getEvent';
