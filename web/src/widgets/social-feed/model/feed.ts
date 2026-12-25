import { getApiErrorStatus, shouldRetryRequest } from '@/shared/api/errors';
import { getFeed, getPost, socialKeys, type IAuthor, type IPost, type IPostPage } from '@/shared/api/social';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

/** Разные аккаунты никогда не используют одну кэшированную личную ленту. */
export const feedQueryOptions = (viewerId: number) =>
  infiniteQueryOptions({
    queryKey: socialKeys.feed(viewerId),
    queryFn: ({ pageParam, signal }) => getFeed({ beforeId: pageParam, limit: 20 }, signal),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    refetchInterval: 30_000,
    staleTime: 0,
    gcTime: 0,
    retry: shouldRetryRequest,
  });

export const singlePostQueryOptions = (id: number) =>
  queryOptions({
    queryKey: socialKeys.post(id),
    queryFn: ({ signal }) => getPost(id, signal),
    refetchInterval: 30_000,
    staleTime: 0,
    gcTime: 0,
    retry: shouldRetryRequest,
  });

/** Не показываем старое содержимое после 404 или неудачной проверки доступности. */
export const visiblePost = (post: IPost | undefined, error: unknown) => (error ? undefined : post);
export const isPostUnavailable = (error: unknown) => [403, 404].includes(getApiErrorStatus(error) ?? 0);

/** При повторном запросе страниц удалённые/скрытые элементы исчезают; дубликаты между страницами исключены. */
export const feedPosts = (pages: IPostPage[] = []): IPost[] => {
  const seen = new Set<number>();
  return pages.flatMap((page) =>
    page.items.filter((post) => {
      if (seen.has(post.id)) return false;
      seen.add(post.id);
      return true;
    }),
  );
};

export const suggestedAuthors = (authors: IAuthor[], viewerId: number) =>
  authors.filter((author) => author.id !== viewerId).slice(0, 6);
