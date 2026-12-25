'use client';

import { PostCard } from '@/entities/post';
import { getApiErrorMessage } from '@/shared/api/errors';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { PageMessage } from '@/shared/ui/PageMessage';
import { Skeleton } from '@/shared/ui/Skeleton';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { isPostUnavailable, singlePostQueryOptions, visiblePost } from '../model/feed';

export const SinglePost = ({ id }: { id: number }) => {
  const query = useQuery(singlePostQueryOptions(id));
  const post = visiblePost(query.data, query.error);
  if (query.isPending)
    return (
      <div role="status" aria-busy="true" aria-label="Загружаем пост" className="min-w-0 space-y-5">
        <Skeleton loading className="h-96 w-full rounded-xl" />
        <Skeleton loading containerClassName="w-44 max-w-full" className="h-13 rounded-[15px]" />
        <span className="sr-only">Загружаем пост…</span>
      </div>
    );
  if (isPostUnavailable(query.error)) {
    return (
      <PageMessage title="Пост недоступен" description="Пост удалён, скрыт или автор закрыл свой публичный профиль.">
        <TransitionLink href={ERoutesEnum.Organizations} className={secondaryButtonClassName}>
          Посмотреть организации
        </TransitionLink>
      </PageMessage>
    );
  }
  if (query.isError || !post) {
    return (
      <div className="space-y-4">
        <ErrorAlert title="Не удалось загрузить пост" message={getApiErrorMessage(query.error)} />
        <Button className={secondaryButtonClassName} onPress={() => void query.refetch()}>
          Попробовать ещё раз
        </Button>
      </div>
    );
  }
  return (
    <div className="min-w-0 space-y-5">
      <h1>Пост</h1>
      <PostCard post={post} />
      <TransitionLink href={post.author.profileUrl} className={secondaryButtonClassName}>
        Все посты автора
      </TransitionLink>
    </div>
  );
};
