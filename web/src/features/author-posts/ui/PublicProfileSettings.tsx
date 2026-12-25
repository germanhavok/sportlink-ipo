'use client';

import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorMessage } from '@/shared/api/errors';
import { getMyProfileQueryOptions } from '@/shared/api/profile/api/getMyProfile';
import { patchMyProfile } from '@/shared/api/profile/api/patchMyProfile';
import { mergeProfilePatch } from '@/shared/api/profile/model/mergeProfilePatch';
import { socialKeys } from '@/shared/api/social';
import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Button } from '@heroui/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/** Рендерит переключатель публичности и сверяет профиль после PATCH, сохраняя параллельные настройки. */
export const PublicProfileSettings = ({ isPublic }: { isPublic: boolean }) => {
  const { data: me, isPending: isMePending } = useQuery(getMeQueryOptions());
  const queryClient = useQueryClient();
  const profileQueryKey = getMyProfileQueryOptions().queryKey;
  const mutation = useMutation({
    mutationFn: () => patchMyProfile({ isPublic: !isPublic }),
    onMutate: () => queryClient.cancelQueries({ queryKey: profileQueryKey }),
    onSuccess: async (profile) => {
      queryClient.removeQueries({ queryKey: socialKeys.all });
      await queryClient.cancelQueries({ queryKey: profileQueryKey });
      queryClient.setQueryData(profileQueryKey, (current) =>
        mergeProfilePatch(current, profile, { isPublic: profile.isPublic }),
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: profileQueryKey }),
        queryClient.invalidateQueries({ queryKey: socialKeys.all }),
      ]);
    },
  });
  return (
    <section className="sl-panel flex min-w-0 flex-col gap-4 p-5 tablet-sm:p-6" aria-label="Публичность профиля">
      <h2 className="text-xl font-semibold">Публичная страница и посты</h2>
      <p className="text-body-large">
        {isPublic ? 'Публичная страница включена.' : 'Сейчас публичная страница выключена.'} Если включить её, ваше имя,
        посты и фотографии будут видны всем, даже без входа. Другие участники смогут подписаться на ваши публикации.
      </p>
      <p className="text-base text-zinc-600">
        Логин и настройки подбора встреч на публичной странице не показываются. Если выключить публичность, страница,
        посты и фото станут недоступны другим. Посты сохранятся и появятся снова после включения.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button
          className={cn(
            isPublic ? secondaryButtonClassName : primaryButtonClassName,
            'h-auto w-full whitespace-normal tablet-sm:w-auto',
          )}
          isPending={mutation.isPending}
          onPress={() => {
            if (!mutation.isPending) mutation.mutate();
          }}
        >
          {mutation.isPending
            ? 'Сохраняем…'
            : isPublic
              ? 'Выключить публичную страницу'
              : 'Включить публичную страницу'}
        </Button>
        {isPublic && isMePending && (
          <div role="status" aria-label="Загружаем ссылку на публичную страницу" className="w-full tablet-sm:w-72">
            <Skeleton className="h-13 rounded-[15px]" />
            <span className="sr-only">Загружаем ссылку на публичную страницу…</span>
          </div>
        )}
        {isPublic && me && (
          <TransitionLink
            href={`/people/${me.id}`}
            className={cn(secondaryButtonClassName, 'w-full whitespace-normal text-center tablet-sm:w-auto')}
          >
            Моя публичная страница и посты
          </TransitionLink>
        )}
      </div>
      {mutation.error && <ErrorAlert message={getApiErrorMessage(mutation.error)} />}
      {mutation.isSuccess && (
        <p role="status" className="text-base">
          Настройки публичности сохранены.
        </p>
      )}
    </section>
  );
};
