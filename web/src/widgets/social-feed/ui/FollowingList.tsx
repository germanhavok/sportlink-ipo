'use client';

import { getApiErrorMessage } from '@/shared/api/errors';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Button } from '@heroui/react';
import { useInfiniteQuery, useMutation } from '@tanstack/react-query';
import { followedAuthors, followingQueryOptions, unfollowMutationOptions } from '../model/following';

export const FollowingList = ({ viewerId }: { viewerId: number }) => {
  const query = useInfiniteQuery(followingQueryOptions(viewerId));
  const authors = followedAuthors(query.data?.pages);
  return (
    <section className="sl-panel min-w-0 space-y-4" aria-labelledby="following-title">
      <h2 id="following-title" className="text-xl font-semibold">
        Мои подписки
      </h2>
      <p className="text-base text-zinc-600">
        Здесь можно отписаться от любого автора, даже если его публичная страница закрыта.
      </p>
      {query.isPending ? (
        <FollowingSkeleton />
      ) : query.isError ? (
        <div className="space-y-3">
          <ErrorAlert title="Не удалось загрузить подписки" message={getApiErrorMessage(query.error)} />
          <Button className={secondaryButtonClassName} onPress={() => void query.refetch()}>
            Попробовать ещё раз
          </Button>
        </div>
      ) : authors.length === 0 ? (
        <p className="text-base">
          Вы пока ни на кого не подписаны. Найдите автора и нажмите «Подписаться» на его странице.
        </p>
      ) : (
        <ul className="space-y-3">
          {authors.map((author) => (
            <FollowingRow key={author.id} author={author} viewerId={viewerId} />
          ))}
        </ul>
      )}
      {query.isFetchingNextPage && <FollowingSkeleton count={2} label="Загружаем ещё подписки" />}
      {!query.isError && query.hasNextPage && (
        <Button
          className={`${secondaryButtonClassName} w-full`}
          isDisabled={query.isFetching}
          isPending={query.isFetchingNextPage}
          onPress={() => {
            if (!query.isFetching) void query.fetchNextPage();
          }}
        >
          {query.isFetchingNextPage ? 'Загружаем…' : 'Показать ещё подписки'}
        </Button>
      )}
    </section>
  );
};

/** Заглушки по размеру строк подписок (мобильная колонка и строка от tablet-sm), чтобы список не прыгал. */
const FollowingSkeleton = ({ count = 3, label = 'Загружаем подписки' }: { count?: number; label?: string }) => (
  <div role="status" aria-busy="true" aria-label={label}>
    <Skeleton loading count={count} containerClassName="gap-3" className="h-39 w-full rounded-xl tablet-sm:h-25" />
    <span className="sr-only">{label}…</span>
  </div>
);

const FollowingRow = ({
  author,
  viewerId,
}: {
  author: ReturnType<typeof followedAuthors>[number];
  viewerId: number;
}) => {
  const mutation = useMutation(unfollowMutationOptions(viewerId));
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-xl border border-zinc-200 p-4">
      <div className="flex min-w-0 flex-col gap-3 tablet-sm:flex-row tablet-sm:items-center tablet-sm:justify-between">
        <div className="min-w-0">
          {author.href ? (
            <TransitionLink
              href={author.href}
              className="inline-flex min-h-11 items-center text-lg font-semibold underline [overflow-wrap:anywhere]"
            >
              {author.name}
            </TransitionLink>
          ) : (
            <p className="text-lg font-semibold [overflow-wrap:anywhere]">{author.name}</p>
          )}
          {author.available && (
            <p className="text-base text-zinc-600">{author.kind === 'organization' ? 'Организация' : 'Участник'}</p>
          )}
        </div>
        <Button
          className={`${secondaryButtonClassName} w-full shrink-0 tablet-sm:w-auto`}
          isPending={mutation.isPending}
          aria-label={`Отписаться: ${author.name}`}
          onPress={() => {
            if (!mutation.isPending) mutation.mutate(author.id);
          }}
        >
          {mutation.isPending ? 'Отписываемся…' : 'Отписаться'}
        </Button>
      </div>
      {mutation.error && <ErrorAlert message={getApiErrorMessage(mutation.error)} />}
    </li>
  );
};
