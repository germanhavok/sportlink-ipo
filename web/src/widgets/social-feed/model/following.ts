import { shouldRetryRequest } from '@/shared/api/errors';
import { getFollowing, socialKeys, unfollowAuthor } from '@/shared/api/social';
import { infiniteQueryOptions, mutationOptions, type InfiniteData } from '@tanstack/react-query';

export type IFollowingPage = Awaited<ReturnType<typeof getFollowing>>;
export type IFollowedAuthor = IFollowingPage['items'][number];
export const followingKey = (viewerId: number) => ['social', 'following', viewerId] as const;

export const followingQueryOptions = (viewerId: number) =>
  infiniteQueryOptions({
    queryKey: followingKey(viewerId),
    queryFn: ({ pageParam, signal }) => getFollowing({ beforeId: pageParam, limit: 20 }, signal),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    refetchInterval: 30_000,
    staleTime: 0,
    gcTime: 0,
    retry: shouldRetryRequest,
  });

/** Недоступный профиль не раскрывает прежнее имя и не предлагает неработающую ссылку. */
export const followedAuthors = (pages: IFollowingPage[] = []) => {
  const seen = new Set<number>();
  return pages
    .flatMap((page) => page.items)
    .filter((author) => {
      if (seen.has(author.id)) return false;
      seen.add(author.id);
      return true;
    })
    .map((author) => ({
      ...author,
      name: author.available ? author.name : 'Автор больше недоступен',
      href: author.available ? author.profileUrl : null,
    }));
};

/** Отписка работает по account ID даже после закрытия или блокировки публичного профиля. */
export const unfollowMutationOptions = (viewerId: number) =>
  mutationOptions({
    mutationKey: ['social', 'unfollow', viewerId],
    mutationFn: unfollowAuthor,
    retry: false,
    onSuccess: async (_result, authorId, _context, { client }) => {
      client.setQueryData<InfiniteData<IFollowingPage>>(
        followingKey(viewerId),
        (data) =>
          data && {
            ...data,
            pages: data.pages.map((page) => ({
              ...page,
              items: page.items.filter((author) => author.id !== authorId),
            })),
          },
      );
      await client.invalidateQueries({ queryKey: socialKeys.all });
    },
  });
