'use client';

import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorMessage } from '@/shared/api/errors';
import { deletePost, socialKeys, type IPost } from '@/shared/api/social';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button, Modal } from '@heroui/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { canDeletePost, deleteOwnedPost } from '../model/postRules';

export const DeletePostButton = ({ post }: { post: IPost }) => {
  const { data: me, isPending: isMePending } = useQuery(getMeQueryOptions());
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const mutation = useMutation({
    mutationFn: () =>
      deleteOwnedPost(post, me, deletePost, () => queryClient.invalidateQueries({ queryKey: socialKeys.all })),
    onSuccess: () => setOpen(false),
  });
  // Пока неизвестно, чей это пост для зрителя, держим место под кнопку «Удалить»
  if (isMePending)
    return (
      <div role="status" aria-label="Проверяем, можно ли удалить пост">
        <Skeleton containerClassName="w-28 max-w-full" className="h-13 rounded-[15px]" />
        <span className="sr-only">Проверяем, можно ли удалить пост…</span>
      </div>
    );
  if (!canDeletePost(me, post)) return null;
  const close = () => {
    if (!mutation.isPending) {
      setOpen(false);
      mutation.reset();
    }
  };
  return (
    <>
      <Button className={secondaryButtonClassName} onPress={() => setOpen(true)} aria-label="Удалить свой пост">
        Удалить
      </Button>
      <Modal.Root
        isOpen={open}
        onOpenChange={(value) => {
          if (!value) close();
        }}
      >
        <Modal.Backdrop className="bg-foreground/30">
          <Modal.Container placement="center">
            <Modal.Dialog className="w-full max-w-120 rounded-xl bg-background p-6">
              <Modal.Header>
                <Modal.Heading className="text-2xl font-semibold">Удалить пост?</Modal.Heading>
              </Modal.Header>
              <Modal.Body className="flex flex-col gap-4">
                <p className="text-body-large">
                  Пост и фото исчезнут со страницы и из лент подписчиков. Восстановить их не получится.
                </p>
                {mutation.error && <ErrorAlert message={getApiErrorMessage(mutation.error)} />}
              </Modal.Body>
              <Modal.Footer className="mt-3 flex flex-col gap-3 tablet-sm:flex-row">
                <Button className={secondaryButtonClassName} isDisabled={mutation.isPending} onPress={close}>
                  Оставить пост
                </Button>
                <Button
                  className={primaryButtonClassName}
                  isPending={mutation.isPending}
                  onPress={() => {
                    if (!mutation.isPending) mutation.mutate();
                  }}
                >
                  {mutation.isPending ? 'Удаляем…' : 'Удалить пост'}
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>
    </>
  );
};
