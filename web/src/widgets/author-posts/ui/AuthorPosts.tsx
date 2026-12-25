'use client';

import { PostCard } from '@/entities/post';
import { canPublishPost, DeletePostButton, PostComposer, SubscribeButton } from '@/features/author-posts';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorMessage, getApiErrorStatus } from '@/shared/api/errors';
import { getAuthorPosts, socialKeys, type IAuthor } from '@/shared/api/social';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

export const AuthorPosts = ({ author }: { author: IAuthor }) => {
  const { data: me } = useQuery(getMeQueryOptions());
  const posts = useInfiniteQuery({
    queryKey: socialKeys.posts(author.id),
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam, signal }) => getAuthorPosts(author.id, { beforeId: pageParam }, signal),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    refetchInterval: 30_000,
    retry: false,
  });
  const unavailable = posts.isError && getApiErrorStatus(posts.error) === 404;
  const items = posts.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <section className="flex min-w-0 flex-col gap-5" aria-label="Посты автора">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-semibold">Посты</h2>
        {!unavailable && <SubscribeButton authorId={author.id} />}
      </div>
      {canPublishPost(me, author) && !unavailable && <PostComposer key={author.id} />}
      {posts.isPending && (
        <div role="status" aria-busy="true" aria-label="Загружаем посты">
          <Skeleton count={2} containerClassName="gap-5" className="h-56 w-full rounded-(--sl-radius-card)" />
          <span className="sr-only">Загружаем посты…</span>
        </div>
      )}
      {posts.isError && (
        <div className="flex flex-col items-start gap-3">
          <ErrorAlert
            message={unavailable ? 'Публичная страница больше недоступна.' : getApiErrorMessage(posts.error)}
          />
          {!unavailable && (
            <Button className={secondaryButtonClassName} onPress={() => void posts.refetch()}>
              Попробовать ещё раз
            </Button>
          )}
        </div>
      )}
      {!posts.isPending && !posts.isError && items.length === 0 && (
        <p className="sl-panel p-5 text-body-large">
          {canPublishPost(me, author)
            ? 'Здесь пока нет постов. Расскажите о себе или добавьте фото.'
            : 'Автор пока ничего не опубликовал.'}
        </p>
      )}
      {!posts.isError &&
        items.map((post) => <PostCard key={post.id} post={post} actions={<DeletePostButton post={post} />} />)}
      {posts.isFetchingNextPage && (
        <div role="status" aria-busy="true" aria-label="Загружаем ещё посты">
          <Skeleton count={2} containerClassName="gap-5" className="h-56 w-full rounded-(--sl-radius-card)" />
          <span className="sr-only">Загружаем ещё посты…</span>
        </div>
      )}
      {!posts.isError && posts.hasNextPage && (
        <Button
          className={secondaryButtonClassName}
          isPending={posts.isFetchingNextPage}
          onPress={() => {
            if (!posts.isFetchingNextPage) void posts.fetchNextPage();
          }}
        >
          {posts.isFetchingNextPage ? 'Загружаем…' : 'Показать ещё посты'}
        </Button>
      )}
    </section>
  );
};
