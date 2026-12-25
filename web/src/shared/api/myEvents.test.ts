import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createEvent,
  eventKeys,
  getActivityFormats,
  getOwnEvent,
  getOwnEvents,
  getPublicEvent,
  updateEvent,
} from './myEvents';
import type { components } from './schema/auth-service';

type ICreateEvent = components['schemas']['CreateEventDto'];

const clients = vi.hoisted(() => ({
  authGet: vi.fn(),
  authPost: vi.fn(),
  authPatch: vi.fn(),
  publicGet: vi.fn(),
  publicPost: vi.fn(),
}));

vi.mock('./client', () => ({
  authApiClient: { GET: clients.authGet, POST: clients.authPost, PATCH: clients.authPatch },
  authApiClientNoAuth: { GET: clients.publicGet, POST: clients.publicPost },
}));

beforeEach(() => vi.clearAllMocks());

const ok = (data: unknown) => ({ response: new Response(null, { status: 200 }), data });
const failure = (status: number, message: string) => ({
  response: new Response(null, { status }),
  error: { statusCode: status, message },
});

const event = { id: 5, version: 3, title: 'Турнир' };
const page = { items: [event], total: 1, page: 1, limit: 100 };

describe('ключи кеша личных мероприятий', () => {
  it('держит список и карточку под общим префиксом для сброса после записи', () => {
    expect(eventKeys.all).toEqual(['own-events']);
    expect(eventKeys.detail(5)).toEqual(['own-events', 'detail', 5]);
    expect(eventKeys.list()).toEqual(['own-events', 'list', null]);
    expect(eventKeys.list({ id: 5, page: 1, limit: 1 })).toEqual(['own-events', 'list', { id: 5, page: 1, limit: 1 }]);
  });
});

describe('чтение своих мероприятий', () => {
  it('читает одно мероприятие приватным POST с фильтром по id, а не публичным GET', async () => {
    clients.authPost.mockResolvedValue(ok(page));
    const signal = new AbortController().signal;

    const result = await getOwnEvent(5, signal);

    expect(result).toEqual(event);
    expect(clients.authPost).toHaveBeenCalledExactlyOnceWith('/api/v1/events/query-own', {
      body: { page: 1, limit: 1, id: 5 },
      signal,
    });
    expect(clients.publicPost).not.toHaveBeenCalled();
    expect(clients.authGet).not.toHaveBeenCalled();
    expect(clients.publicGet).not.toHaveBeenCalled();
  });

  it('бросает 404, когда приватная выдача не содержит запрошенное мероприятие', async () => {
    clients.authPost.mockResolvedValue(ok({ items: [], total: 0, page: 1, limit: 1 }));

    await expect(getOwnEvent(5)).rejects.toMatchObject({ status: 404 });
  });

  it('добирает обязательные page и limit к фильтру и пробрасывает сигнал отмены', async () => {
    clients.authPost.mockResolvedValue(ok(page));
    const signal = new AbortController().signal;

    const result = await getOwnEvents({ search: 'турнир', page: 2, limit: 100 }, signal);

    expect(result).toEqual(page);
    expect(clients.authPost).toHaveBeenCalledExactlyOnceWith('/api/v1/events/query-own', {
      body: { page: 2, limit: 100, search: 'турнир' },
      signal,
    });
  });

  it('не превращает ошибку API в пустой успешный список', async () => {
    clients.authPost.mockResolvedValue(failure(401, 'Не авторизован'));

    await expect(getOwnEvents()).rejects.toMatchObject({ status: 401, message: 'Не авторизован' });
  });

  it('читает форматы участия и публичную карточку публичным клиентом', async () => {
    const formats = [{ format: 'open_group', label: 'Открытая группа', allowedModes: [], requiredFields: [] }];
    clients.publicGet.mockResolvedValueOnce(ok(formats)).mockResolvedValueOnce(ok(event));
    const signal = new AbortController().signal;

    await expect(getActivityFormats(signal)).resolves.toEqual(formats);
    await expect(getPublicEvent(5, signal)).resolves.toEqual(event);

    expect(clients.publicGet).toHaveBeenNthCalledWith(1, '/api/v1/activity-formats', { signal });
    expect(clients.publicGet).toHaveBeenNthCalledWith(2, '/api/v1/events/{id}', {
      params: { path: { id: 5 } },
      signal,
    });
  });
});

describe('запись личных мероприятий', () => {
  it('создаёт черновик без автора в теле — его определяет сессия', async () => {
    clients.authPost.mockResolvedValue(ok(event));
    const input: ICreateEvent = {
      sportId: 1,
      title: 'Турнир',
      description: 'Описание',
      registrationMode: 'free',
      startsAt: '2026-11-01T09:00:00Z',
      location: 'Москва',
    };

    await expect(createEvent(input)).resolves.toEqual(event);
    expect(clients.authPost).toHaveBeenCalledExactlyOnceWith('/api/v1/events', { body: input });
  });

  it('отправляет версию в If-Match в двойных кавычках при сохранении и публикации', async () => {
    clients.authPatch.mockResolvedValue(ok(event));
    clients.authPost.mockResolvedValue(ok({ ...event, status: 'published', version: 4 }));

    await updateEvent(5, 3, { title: 'Новое название' });

    expect(clients.authPatch).toHaveBeenCalledExactlyOnceWith('/api/v1/events/{id}', {
      params: { path: { id: 5 }, header: { 'If-Match': '"3"' } },
      body: { title: 'Новое название' },
    });
  });

  it('пробрасывает 412 как ошибку устаревшей версии, не повторяя запись автоматически', async () => {
    clients.authPatch.mockResolvedValue(failure(412, 'Ресурс уже изменён: обновите данные'));

    await expect(updateEvent(5, 3, { title: 'Новое название' })).rejects.toMatchObject({ status: 412 });
    expect(clients.authPatch).toHaveBeenCalledTimes(1);
  });
});
