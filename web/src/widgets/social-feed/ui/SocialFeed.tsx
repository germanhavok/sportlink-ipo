'use client';

import { PostCard } from '@/entities/post';
import { useAuthModalStore } from '@/features/auth-modal';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorMessage, shouldRetryRequest } from '@/shared/api/errors';
import { getAuthors, socialKeys } from '@/shared/api/social';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { PageMessage } from '@/shared/ui/PageMessage';
import { Skeleton } from '@/shared/ui/Skeleton';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { feedPosts, feedQueryOptions, suggestedAuthors } from '../model/feed';
import { FollowingList } from './FollowingList';

export const SocialFeed = () => {
  const me = useQuery(getMeQueryOptions());
  const openLogin = useAuthModalStore((store) => store.openWithReturn);
  if (me.isPending)
    return (
      <div role="status" aria-busy="true" aria-label="Проверяем аккаунт" className="min-w-0 space-y-6">
        <Skeleton loading containerClassName="w-40 max-w-full" className="h-10 rounded-lg" />
        <Skeleton loading className="h-64 w-full rounded-xl" />
        <span className="sr-only">Проверяем аккаунт…</span>
      </div>
    );
  if (me.isError) {
    return <ErrorAlert title="Не удалось проверить аккаунт" message={getApiErrorMessage(me.error)} />;
  }
  if (!me.data) {
    return (
      <PageMessage
        title="Ваша лента"
        description="Войдите, чтобы читать новые посты людей и организаций, на которых вы подписаны."
      >
        <Button className={primaryButtonClassName} onPress={() => openLogin(ERoutesEnum.Feed)}>
          Войти
        </Button>
      </PageMessage>
    );
  }
  return <AuthenticatedFeed key={me.data.id} viewerId={me.data.id} canFollow={me.data.role === 'user'} />;
};

const AuthenticatedFeed = ({ viewerId, canFollow }: { viewerId: number; canFollow: boolean }) => {
  const feed = useInfiniteQuery(feedQueryOptions(viewerId));
  const posts = feedPosts(feed.data?.pages);

  return (
    <div className="min-w-0 space-y-6">
      <header className="space-y-3">
        <h1>Лента</h1>
        <p className="text-body-large text-zinc-700">Новые посты людей и организаций, на которых вы подписаны.</p>
      </header>
      {canFollow && <FollowingList viewerId={viewerId} />}
      {feed.isPending ? (
        <div role="status" aria-busy="true" aria-label="Загружаем ленту">
          <Skeleton loading count={3} containerClassName="gap-5" className="h-48 w-full rounded-xl" />
          <span className="sr-only">Загружаем ленту…</span>
        </div>
      ) : feed.isError ? (
        <div className="space-y-4">
          <ErrorAlert title="Не удалось загрузить ленту" message={getApiErrorMessage(feed.error)} />
          <Button className={secondaryButtonClassName} onPress={() => void feed.refetch()}>
            Попробовать ещё раз
          </Button>
        </div>
      ) : posts.length === 0 ? (
        <AuthorDiscovery viewerId={viewerId} />
      ) : (
        <>
          <div className="space-y-5">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
          {feed.isFetchingNextPage && (
            <div role="status" aria-busy="true" aria-label="Загружаем ещё посты">
              <Skeleton loading count={2} containerClassName="gap-5" className="h-48 w-full rounded-xl" />
              <span className="sr-only">Загружаем ещё посты…</span>
            </div>
          )}
          {feed.hasNextPage && (
            <Button
              className={`${secondaryButtonClassName} w-full`}
              isPending={feed.isFetchingNextPage}
              isDisabled={feed.isFetching}
              onPress={() => void feed.fetchNextPage()}
            >
              {feed.isFetchingNextPage ? 'Загружаем посты…' : 'Показать ещё'}
            </Button>
          )}
          {!feed.hasNextPage && <p className="text-center text-base text-zinc-600">Вы прочитали все посты.</p>}
        </>
      )}
    </div>
  );
};

const AuthorDiscovery = ({ viewerId }: { viewerId: number }) => {
  const authors = useQuery({
    queryKey: socialKeys.authors,
    queryFn: ({ signal }) => getAuthors({ limit: 20 }, signal),
    retry: shouldRetryRequest,
    refetchInterval: 30_000,
  });
  const suggestions = suggestedAuthors(authors.data?.items ?? [], viewerId);
  return (
    <section className="sl-panel min-w-0 space-y-5" aria-labelledby="empty-feed-title">
      <h2 id="empty-feed-title" className="text-xl font-semibold">
        В ленте пока нет постов
      </h2>
      <p className="text-body-large text-zinc-700">
        Откройте профиль человека или организации и нажмите «Подписаться». Их новые посты появятся здесь. Если вы уже
        подписаны, дождитесь первой публикации.
      </p>
      {authors.isPending ? (
        <div role="status" aria-busy="true" aria-label="Загружаем авторов">
          <Skeleton loading count={2} containerClassName="gap-3" className="h-24 w-full rounded-xl" />
          <span className="sr-only">Загружаем авторов…</span>
        </div>
      ) : authors.isError ? (
        <div className="space-y-3">
          <p role="alert" className="text-base text-foreground-error">
            Не удалось загрузить авторов.
          </p>
          <Button className={secondaryButtonClassName} onPress={() => void authors.refetch()}>
            Попробовать ещё раз
          </Button>
        </div>
      ) : suggestions.length > 0 ? (
        <ul className="space-y-3">
          {suggestions.map((author) => (
            <li
              key={author.id}
              className="flex min-w-0 flex-col gap-3 rounded-xl border border-zinc-200 p-4 tablet-sm:flex-row tablet-sm:items-center tablet-sm:justify-between"
            >
              <div className="min-w-0">
                <p className="text-lg font-semibold wrap-anywhere">{author.name}</p>
                <p className="text-base text-zinc-600">{author.kind === 'organization' ? 'Организация' : 'Участник'}</p>
              </div>
              <TransitionLink href={author.profileUrl} className={`${secondaryButtonClassName} shrink-0`}>
                Открыть профиль
              </TransitionLink>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-base text-zinc-600">Публичные авторы появятся здесь, когда откроют свои профили.</p>
      )}
      <TransitionLink href={ERoutesEnum.Organizations} className={secondaryButtonClassName}>
        Найти организацию
      </TransitionLink>
    </section>
  );
};
