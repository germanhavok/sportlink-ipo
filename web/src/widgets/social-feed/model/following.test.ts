import { QueryClient, type InfiniteData } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  followedAuthors,
  followingKey,
  followingQueryOptions,
  unfollowMutationOptions,
  type IFollowingPage,
} from './following';

const clients = vi.hoisted(() => ({ get: vi.fn(), remove: vi.fn() }));
vi.mock('@/shared/api/client', () => ({
  authApiClient: { GET: clients.get, DELETE: clients.remove },
  authApiClientNoAuth: { GET: clients.get },
}));
vi.mock('@/shared/lib/env', () => ({ env: { NEXT_PUBLIC_BACKEND_BASE_URL: 'https://api.test' } }));
afterEach(() => vi.clearAllMocks());
const author = {
  id: 15,
  name: 'Спортивный клуб',
  kind: 'organization' as const,
  organizationId: 5,
  profileUrl: '/organizations/5',
  available: true,
};
const unavailable = {
  id: 7,
  name: 'Прежнее приватное имя',
  kind: 'user' as const,
  organizationId: null,
  profileUrl: '/people/7',
  available: false,
};
const page: IFollowingPage = { items: [author, unavailable], nextCursor: null };
const response = (data: unknown) => ({ data, response: new Response(null, { status: 200 }) });

describe('управление подписками в ленте', () => {
  it('маскирует закрытых авторов, убирает ссылки, сохраняет account ID для отписки и исключает дубликаты', () => {
    const items = followedAuthors([page, { items: [unavailable], nextCursor: null }]);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ id: 15, name: 'Спортивный клуб', href: '/organizations/5' });
    expect(items[1]).toMatchObject({ id: 7, name: 'Автор больше недоступен', href: null });
  });
  it('передаёт keyset cursor и изолирует списки разных аккаунтов', async () => {
    const cache = new QueryClient();
    clients.get
      .mockResolvedValueOnce(response({ items: [author], nextCursor: 15 }))
      .mockResolvedValueOnce(response({ items: [unavailable], nextCursor: null }));
    const data = await cache.fetchInfiniteQuery({ ...followingQueryOptions(1), pages: 2 });
    expect(data.pages.flatMap((item) => item.items.map((entry) => entry.id))).toEqual([15, 7]);
    expect(clients.get.mock.calls[1][0]).toBe('/api/v1/subscriptions');
    expect(clients.get.mock.calls[1][1]).toMatchObject({
      params: { query: { beforeId: 15, limit: 20 } },
      signal: expect.any(AbortSignal),
    });
    expect(followingKey(1)).not.toEqual(followingKey(2));
    expect(cache.getQueryData(followingKey(2))).toBeUndefined();
    cache.clear();
  });
  it('отписывается от закрытого автора по account ID и обновляет все социальные представления', async () => {
    const cache = new QueryClient();
    cache.setQueryData(followingKey(1), { pages: [page], pageParams: [undefined] });
    cache.setQueryData(['social', 'feed', 1], { pages: [] });
    cache.setQueryData(['social', 'subscription', 7, 1], { subscribed: true });
    clients.remove.mockResolvedValue({ response: new Response(null, { status: 204 }) });
    await cache.getMutationCache().build(cache, unfollowMutationOptions(1)).execute(7);
    expect(clients.remove).toHaveBeenCalledWith('/api/v1/authors/{id}/subscription', { params: { path: { id: 7 } } });
    expect(cache.getQueryData<InfiniteData<IFollowingPage>>(followingKey(1))?.pages[0].items).toEqual([author]);
    for (const key of [followingKey(1), ['social', 'feed', 1], ['social', 'subscription', 7, 1]])
      expect(cache.getQueryState(key)?.isInvalidated).toBe(true);
    cache.clear();
  });
  it('ошибка отписки сохраняет автора и позволяет повторить действие, без автоматического повторного запроса', async () => {
    const cache = new QueryClient();
    cache.setQueryData(followingKey(1), { pages: [page], pageParams: [undefined] });
    clients.remove
      .mockResolvedValueOnce({ response: new Response(null, { status: 500 }), error: { message: 'Попробуйте снова' } })
      .mockResolvedValueOnce({ response: new Response(null, { status: 204 }) });
    const options = unfollowMutationOptions(1);
    await expect(cache.getMutationCache().build(cache, options).execute(7)).rejects.toMatchObject({ status: 500 });
    expect(clients.remove).toHaveBeenCalledTimes(1);
    expect(cache.getQueryData<InfiniteData<IFollowingPage>>(followingKey(1))?.pages[0].items).toEqual(page.items);
    await cache.getMutationCache().build(cache, options).execute(7);
    expect(clients.remove).toHaveBeenCalledTimes(2);
    expect(cache.getQueryData<InfiniteData<IFollowingPage>>(followingKey(1))?.pages[0].items).toEqual([author]);
    cache.clear();
  });
});
