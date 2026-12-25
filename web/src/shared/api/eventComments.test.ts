import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getEventComments, getEventCommentsInfiniteQueryOptions } from './events/api/getEventComments';

const clients = vi.hoisted(() => ({ authGet: vi.fn(), publicGet: vi.fn() }));

vi.mock('./client', () => ({
  authApiClient: { GET: clients.authGet },
  authApiClientNoAuth: { GET: clients.publicGet },
}));

beforeEach(() => vi.clearAllMocks());

describe('обсуждение в кабинете организатора', () => {
  it('читает сообщения через клиент с токеном владельца, сохраняя страницу и отмену запроса', async () => {
    const page = { items: [{ id: 4, body: 'Где встречаемся?' }], total: 21, page: 2, limit: 20 };
    clients.authGet.mockResolvedValue({ response: new Response(), data: page });
    const signal = new AbortController().signal;

    await expect(getEventComments(7, 2, signal)).resolves.toEqual(page);
    expect(clients.authGet).toHaveBeenCalledExactlyOnceWith('/api/v1/events/{id}/comments', {
      params: { path: { id: 7 }, query: { page: 2, limit: 20 } },
      signal,
    });
    expect(clients.publicGet).not.toHaveBeenCalled();
  });

  it('не маскирует отсутствие доступа под пустое обсуждение', async () => {
    clients.authGet.mockResolvedValue({
      response: new Response(null, { status: 404 }),
      error: { statusCode: 404, message: 'Мероприятие не найдено' },
    });

    await expect(getEventComments(7, 1)).rejects.toMatchObject({ status: 404 });
  });

  it('обновляет открытое обсуждение и сохраняет доступ к следующим страницам', () => {
    const options = getEventCommentsInfiniteQueryOptions(7);
    const first = { items: [], total: 21, page: 1, limit: 20 };
    const last = { ...first, page: 2 };

    expect(options.refetchInterval).toBe(30_000);
    expect(options.refetchIntervalInBackground).toBe(false);
    expect(options.getNextPageParam!(first, [first], 1, [1])).toBe(2);
    expect(options.getNextPageParam!(last, [first, last], 2, [1, 2])).toBeUndefined();
  });
});
