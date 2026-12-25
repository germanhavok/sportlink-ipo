'use client';

import { getApiErrorStatus } from '@/shared/api/errors';
import { getPostAcceptInviteMutationOptions } from '@/shared/api/invites/api/postAcceptInvite';
import { getInviteErrorMessage } from '@/shared/api/invites/model/errors';
import type { IInviteParticipation } from '@/shared/api/invites/model/types';
import { cn } from '@/shared/lib/cn';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';

export interface IAcceptInviteButtonProps {
  token: string;
  onAccepted?: (participation: IInviteParticipation) => void;
  /** Текст ошибки для пользователя и HTTP-статус (`undefined` — нет связи). */
  onFailed: (message: string, status: number | undefined) => void;
  /** Вызывается перед отправкой, чтобы убрать прошлую ошибку. */
  onStart?: () => void;
  className?: string;
}

/** Кнопка «Принять приглашение»: одно касание, пока запрос идёт, повторно не нажимается. */
export const AcceptInviteButton = ({ token, onAccepted, onFailed, onStart, className }: IAcceptInviteButtonProps) => {
  const queryClient = useQueryClient();
  // Колбэки заданы на уровне мутации, а не в mutate(): после успеха превью ссылки перечитывается (она становится
  // «использованной»), кнопка размонтируется, и колбэки mutate() уже не вызвались бы — «Вы записаны» не показалось бы.
  // isPending обновляется только после рендера: второй быстрый клик успевает отправить повторный запрос
  const inFlightRef = useRef(false);
  const accept = useMutation(
    getPostAcceptInviteMutationOptions(queryClient, token, {
      onSuccess: onAccepted,
      onError: (error) => onFailed(getInviteErrorMessage(error, 'accept'), getApiErrorStatus(error)),
    }),
  );

  const handlePress = () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    onStart?.();
    accept.mutate(
      {},
      {
        onSettled: () => {
          inFlightRef.current = false;
        },
      },
    );
  };

  return (
    <Button
      type="button"
      className={cn(primaryButtonClassName, 'w-full tablet-sm:w-fit', className)}
      isPending={accept.isPending}
      isDisabled={accept.isPending}
      onPress={handlePress}
    >
      {accept.isPending ? 'Записываем…' : 'Принять приглашение'}
    </Button>
  );
};
