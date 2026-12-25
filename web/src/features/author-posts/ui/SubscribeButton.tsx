'use client';

import { useAuthModalStore } from '@/features/auth-modal';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorMessage } from '@/shared/api/errors';
import { followAuthor, getSubscription, socialKeys, unfollowAuthor } from '@/shared/api/social';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { canFollowAuthor } from '../model/postRules';

/** Плашка размером с кнопку подписки, пока проверяются вход и статус подписки. */
const SubscribeSkeleton = () => (
  <div role="status" aria-label="Проверяем подписку">
    <Skeleton loading containerClassName="w-44 max-w-full" className="h-13 rounded-[15px]" />
    <span className="sr-only">Проверяем подписку…</span>
  </div>
);

export const SubscribeButton = ({ authorId }: { authorId: number }) => {
  const me = useQuery(getMeQueryOptions());
  const openAuth = useAuthModalStore((state) => state.open);
  const queryClient = useQueryClient();
  const subscription = useQuery({
    queryKey: socialKeys.subscription(authorId, me.data?.id ?? 0),
    queryFn: ({ signal }) => getSubscription(authorId, signal),
    enabled: canFollowAuthor(me.data, authorId),
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: async () => {
      if (subscription.data?.subscribed) await unfollowAuthor(authorId);
      else await followAuthor(authorId);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: socialKeys.all }),
  });
  if (me.isPending) return <SubscribeSkeleton />;
  if (me.isError) return <ErrorAlert message="Не удалось проверить вход. Обновите страницу, чтобы подписаться." />;
  if (!me.data)
    return (
      <Button className={primaryButtonClassName} onPress={openAuth}>
        Войти и подписаться
      </Button>
    );
  if (!canFollowAuthor(me.data, authorId)) return null;
  if (subscription.isPending) return <SubscribeSkeleton />;
  return (
    <div className="flex min-w-0 flex-col items-start gap-2">
      <Button
        className={subscription.data?.subscribed ? secondaryButtonClassName : primaryButtonClassName}
        isDisabled={subscription.isError}
        isPending={mutation.isPending}
        aria-label={subscription.data?.subscribed ? 'Вы подписаны. Нажмите, чтобы отписаться' : 'Подписаться на автора'}
        onPress={() => {
          if (!mutation.isPending) mutation.mutate();
        }}
      >
        {mutation.isPending ? 'Сохраняем…' : subscription.data?.subscribed ? 'Вы подписаны' : 'Подписаться'}
      </Button>
      {subscription.data?.subscribed && (
        <p className="text-base text-zinc-600">Нажмите «Вы подписаны», чтобы отписаться.</p>
      )}
      {(subscription.error || mutation.error) && (
        <ErrorAlert message={getApiErrorMessage(subscription.error ?? mutation.error)} />
      )}
      {subscription.isError && (
        <Button className={secondaryButtonClassName} onPress={() => void subscription.refetch()}>
          Повторить проверку
        </Button>
      )}
    </div>
  );
};
