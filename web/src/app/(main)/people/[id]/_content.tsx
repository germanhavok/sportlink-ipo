'use client';

import { PublicProfilePage } from '@/features/public-profile';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorMessage, getApiErrorStatus } from '@/shared/api/errors';
import { getPublicProfileQueryOptions } from '@/shared/api/publicProfiles/api';
import { getAuthor, socialKeys } from '@/shared/api/social';
import { cn } from '@/shared/lib/cn';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { PageMessage } from '@/shared/ui/PageMessage';
import { Skeleton } from '@/shared/ui/Skeleton';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { AuthorPosts } from '@/widgets/author-posts';
import { ArrowLeft } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';

/** Объединяет спортивную анкету и публикации, независимо соблюдая публичность каждой части профиля. */
export default function PublicPersonPage({ authorId }: { authorId: number }) {
  const me = useQuery(getMeQueryOptions());
  const viewerId = me.isPending || me.isError ? undefined : (me.data?.id ?? null);
  const sportsProfile = useQuery(getPublicProfileQueryOptions(authorId, viewerId));
  const author = useQuery({
    queryKey: socialKeys.author(authorId),
    queryFn: ({ signal }) => getAuthor(authorId, signal),
    retry: false,
    refetchInterval: 30_000,
  });
  const hasSportsProfile = sportsProfile.isSuccess;
  const hasAuthor = author.isSuccess && author.data.kind === 'user';
  const loading =
    !hasSportsProfile &&
    !hasAuthor &&
    (author.isPending || me.isPending || (viewerId !== undefined && sportsProfile.isPending));
  const unavailable = getApiErrorStatus(author.error) === 404 && getApiErrorStatus(sportsProfile.error) === 404;
  const retry = () => {
    void author.refetch();
    if (me.isError) void me.refetch();
    else void sportsProfile.refetch();
  };
  return (
    <main className="sl-page sl-page--narrow flex w-full min-w-0 flex-col gap-6">
      <TransitionLink
        href={ERoutesEnum.Home}
        className={cn(
          'inline-flex min-h-12 w-fit items-center gap-2 rounded-(--sl-radius-control) text-base font-medium text-foreground underline underline-offset-4',
          'outline-none focus-visible:outline-solid focus-visible:outline-(length:--sl-focus-width) focus-visible:outline-offset-(--sl-focus-offset) focus-visible:outline-focus',
        )}
      >
        <ArrowLeft width={18} height={18} aria-hidden="true" />
        На главную
      </TransitionLink>
      {loading ? (
        <div className="flex flex-col gap-6" role="status" aria-busy="true" aria-label="Загружаем страницу">
          <span className="sr-only">Загружаем страницу…</span>
          <Skeleton className="h-64 w-full rounded-(--sl-radius-card)" />
          <Skeleton className="h-48 w-full rounded-(--sl-radius-card)" />
          <Skeleton className="h-32 w-full rounded-(--sl-radius-card)" />
        </div>
      ) : hasSportsProfile || hasAuthor ? (
        <>
          {hasSportsProfile ? (
            <PublicProfilePage userId={authorId} />
          ) : hasAuthor ? (
            <header className="sl-panel flex min-w-0 flex-col gap-2">
              <p className="text-base text-muted">Публичная страница</p>
              <h1 className="text-title font-semibold text-foreground wrap-anywhere">{author.data.name}</h1>
            </header>
          ) : null}
          {hasAuthor && <AuthorPosts author={author.data} />}
          {((author.isError && getApiErrorStatus(author.error) !== 404) ||
            (sportsProfile.isError && getApiErrorStatus(sportsProfile.error) !== 404) ||
            me.isError) && (
            <section role="alert" className="sl-panel flex flex-col items-start gap-3">
              <p className="text-base text-foreground">Часть страницы пока не загрузилась.</p>
              <Button className={secondaryButtonClassName} onPress={retry}>
                Повторить
              </Button>
            </section>
          )}
        </>
      ) : author.isSuccess && author.data.kind !== 'user' ? (
        <PageMessage title={author.data.name} description="Это страница организации.">
          <TransitionLink href={author.data.profileUrl} className={secondaryButtonClassName}>
            Перейти к организации
          </TransitionLink>
        </PageMessage>
      ) : unavailable ? (
        <PageMessage title="Профиль недоступен" description="Автор не включил публичную страницу или закрыл её.">
          <TransitionLink href={ERoutesEnum.Events} className={secondaryButtonClassName}>
            Найти встречу
          </TransitionLink>
        </PageMessage>
      ) : (
        <div className="flex flex-col items-start gap-4">
          <ErrorAlert message={getApiErrorMessage(author.error ?? sportsProfile.error ?? me.error)} />
          <Button className={secondaryButtonClassName} onPress={retry}>
            Попробовать ещё раз
          </Button>
        </div>
      )}
    </main>
  );
}
