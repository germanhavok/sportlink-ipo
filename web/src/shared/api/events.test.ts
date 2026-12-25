import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getEventsForPeriod } from './events/api/getEvents';

const clients = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('./client', () => ({ authApiClientNoAuth: { GET: clients.get }, authApiClient: { POST: clients.post } }));

beforeEach(() => vi.clearAllMocks());

const period = { from: '2026-09-28T00:00:00.000Z', to: '2026-11-09T00:00:00.000Z' };
const events = (count: number, offset = 0) => Array.from({ length: count }, (_, index) => ({ id: offset + index + 1 }));

describe('публичный календарь мероприятий', () => {
  it('загружает больше пяти страниц и сохраняет сигнал отмены на каждой странице', async () => {
    for (let page = 1; page <= 7; page += 1) {
      clients.get.mockResolvedValueOnce({
        response: new Response(),
        data: { items: events(page === 7 ? 1 : 100, (page - 1) * 100), total: 601, page, limit: 100 },
      });
    }
    const signal = new AbortController().signal;
    const result = await getEventsForPeriod(period, signal);
    expect(result.items).toHaveLength(601);
    expect(result.isTruncated).toBe(false);
    expect(clients.get).toHaveBeenCalledTimes(7);
    expect(clients.get.mock.calls.every(([, options]) => options.signal === signal)).toBe(true);
  });

  it('останавливается на короткой странице и сообщает о неполной выдаче', async () => {
    clients.get.mockResolvedValueOnce({
      response: new Response(),
      data: { items: events(2), total: 601, page: 1, limit: 100 },
    });
    const result = await getEventsForPeriod(period);
    expect(result).toMatchObject({ total: 601, isTruncated: true });
    expect(result.items).toHaveLength(2);
    expect(clients.get).toHaveBeenCalledTimes(1);
  });

  it('читает публичным клиентом все страницы периода с фильтрами и отменой запроса', async () => {
    clients.get
      .mockResolvedValueOnce({
        response: new Response(),
        data: { items: events(100), total: 130, page: 1, limit: 100 },
      })
      .mockResolvedValueOnce({
        response: new Response(),
        data: { items: events(30, 100), total: 130, page: 2, limit: 100 },
      });
    const signal = new AbortController().signal;

    const result = await getEventsForPeriod(
      { ...period, search: '', sportId: 3, specialGroupId: 6, locationType: 'online' },
      signal,
    );

    expect(result).toMatchObject({ total: 130, isTruncated: false });
    expect(result.items).toHaveLength(130);
    expect(clients.get).toHaveBeenNthCalledWith(2, '/api/v1/events', {
      params: {
        query: {
          ...period,
          search: undefined,
          sportId: 3,
          specialGroupId: 6,
          locationType: 'online',
          page: 2,
          limit: 100,
        },
      },
      signal,
    });
    expect(clients.post).not.toHaveBeenCalled();
  });

  it('не превращает ошибку API в пустой успешный список', async () => {
    clients.get.mockResolvedValue({
      response: new Response(null, { status: 503 }),
      error: { statusCode: 503, error: 'Unavailable', message: 'Сервис недоступен' },
    });
    await expect(getEventsForPeriod(period)).rejects.toMatchObject({ status: 503 });
  });
});
