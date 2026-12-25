import { ApiError } from '@/shared/api/errors';
import type { IAuthor, IPost } from '@/shared/api/social';
import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import {
  feedPosts,
  feedQueryOptions,
  isPostUnavailable,
  singlePostQueryOptions,
  suggestedAuthors,
  visiblePost,
} from './feed';

const clients = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/shared/api/client', () => ({
  authApiClient: { GET: clients.get },
  authApiClientNoAuth: { GET: clients.get },
}));
vi.mock('@/shared/lib/env', () => ({ env: { NEXT_PUBLIC_BACKEND_BASE_URL: 'https://api.test' } }));

const author: IAuthor = { id: 2, name: 'Автор', kind: 'user', organizationId: null, profileUrl: '/people/2' };
const post = (id: number): IPost => ({
  id,
  author,
  text: 'Содержимое',
  photoUrl: `/api/v1/posts/${id}/photo`,
  createdAt: '2026-10-20T12:00:00Z',
});
const response = (data: unknown) => ({ data, response: new Response(null, { status: 200 }) });

describe('личная лента и доступность постов', () => {
  it('разделяет кэш пользователей и передаёт серверный cursor для следующей страницы', async () => {
    const client = new QueryClient();
    clients.get.mockReset();
    clients.get
      .mockResolvedValueOnce(response({ items: [post(8)], nextCursor: 8 }))
      .mockResolvedValueOnce(response({ items: [post(3)], nextCursor: null }))
      .mockResolvedValueOnce(response({ items: [], nextCursor: null }));
    const first = await client.fetchInfiniteQuery({ ...feedQueryOptions(1), pages: 2 });
    expect(first.pages.flatMap((page) => page.items.map((item) => item.id))).toEqual([8, 3]);
    expect(clients.get.mock.calls[1][1].params.query).toEqual({ beforeId: 8, limit: 20 });
    const other = await client.fetchInfiniteQuery(feedQueryOptions(99));
    expect(other.pages[0].items).toEqual([]);
    expect(client.getQueryData(feedQueryOptions(1).queryKey)).toEqual(first);
    expect(clients.get).toHaveBeenCalledTimes(3);
    client.clear();
  });

  it('убирает сохранённый пост и фото после ответа о скрытии/удалении', async () => {
    const client = new QueryClient();
    clients.get.mockReset();
    clients.get.mockResolvedValueOnce(response(post(8)));
    await client.fetchQuery(singlePostQueryOptions(8));
    clients.get.mockResolvedValueOnce({
      error: { message: 'Пост не найден' },
      response: new Response(null, { status: 404 }),
    });
    await expect(client.fetchQuery(singlePostQueryOptions(8))).rejects.toMatchObject({ status: 404 });
    const state = client.getQueryState<IPost>(singlePostQueryOptions(8).queryKey)!;
    expect(state.data).toBeDefined(); // TanStack сохраняет прежние данные после ошибки.
    expect(visiblePost(state.data, state.error)).toBeUndefined();
    expect(isPostUnavailable(state.error)).toBe(true);
    expect(visiblePost(post(8), new TypeError('offline'))).toBeUndefined();
    expect(isPostUnavailable(new ApiError({ status: 500, message: 'Ошибка' }))).toBe(false);
    client.clear();
  });

  it('не предлагает подписываться на себя и исключает повторные посты на границе страниц', () => {
    expect(suggestedAuthors([author, { ...author, id: 3 }], 2).map((item) => item.id)).toEqual([3]);
    expect(
      feedPosts([
        { items: [post(8), post(7)], nextCursor: 7 },
        { items: [post(7), post(5)], nextCursor: null },
      ]).map((item) => item.id),
    ).toEqual([8, 7, 5]);
  });
});
