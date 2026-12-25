'use client';

import { getApiErrorDetails } from '@/shared/api/errors';
import { getDeleteEventInviteMutationOptions } from '@/shared/api/invites/api/deleteEventInvite';
import { getInviteErrorMessage } from '@/shared/api/invites/model/errors';
import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Alert, Button, Modal } from '@heroui/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import type { IInvite } from '../model/invites';
import { useRevokeInviteModalStore } from '../model/revokeInviteModalStore';

export const REVOKE_INVITE_WARNING =
  'Ссылка перестанет работать. Кто уже записался по ней, останется в составе мероприятия.';

export interface IRevokeInviteModalProps {
  /** Вызывается после успешного отзыва, когда окно уже закрыто. */
  onRevoked?: (invite: IInvite) => void;
}

/** Подтверждение отзыва ссылки: действие необратимо, но записавшихся не затрагивает. Монтируется один раз рядом со списком. */
export const RevokeInviteModal = ({ onRevoked }: IRevokeInviteModalProps) => {
  const invite = useRevokeInviteModalStore((store) => store.invite);
  const close = useRevokeInviteModalStore((store) => store.close);
  const warningId = useId();
  const queryClient = useQueryClient();
  // Пока окно закрывается, показываем последнюю ссылку, а не пустое окно
  const [shown, setShown] = useState(invite);
  if (invite !== undefined && invite !== shown) {
    setShown(invite);
  }
  const { mutate, isPending, error, reset } = useMutation(getDeleteEventInviteMutationOptions(queryClient));

  const handleClose = () => {
    if (isPending) return;
    close();
    reset();
  };

  const handleConfirm = () => {
    if (!invite || isPending) return;
    mutate(
      { eventId: invite.eventId, inviteId: invite.id },
      {
        onSuccess: () => {
          handleClose();
          onRevoked?.(invite);
        },
      },
    );
  };

  return (
    <Modal.Root isOpen={invite !== undefined} onOpenChange={(open) => !open && handleClose()}>
      <Modal.Backdrop className="bg-foreground/30" isDismissable={!isPending}>
        <Modal.Container placement="center">
          <Modal.Dialog
            role="alertdialog"
            aria-describedby={warningId}
            className="w-full max-w-120 rounded-xl bg-background p-6 tablet-sm:p-8"
          >
            <Modal.CloseTrigger
              aria-label="Закрыть"
              isDisabled={isPending}
              className="end-1.5 top-1.5 size-11 min-w-11"
            />
            <Modal.Header>
              <Modal.Heading className="pe-8 text-title! font-semibold text-foreground">Отозвать ссылку?</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="flex flex-col gap-4">
              <p className="text-body-large font-medium wrap-break-word text-foreground">
                {shown?.label ? `Ссылка «${shown.label}»` : 'Ссылка без подписи'}
              </p>
              <Alert status="warning" className="w-full" id={warningId}>
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Description className="text-base">{REVOKE_INVITE_WARNING}</Alert.Description>
                </Alert.Content>
              </Alert>
              {error && (
                <ErrorAlert message={getInviteErrorMessage(error, 'revoke')} details={getApiErrorDetails(error)} />
              )}
            </Modal.Body>
            <Modal.Footer className="mt-2 flex flex-col-reverse gap-3 tablet-sm:flex-row tablet-sm:justify-end">
              <Button
                type="button"
                className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto')}
                isDisabled={isPending}
                onPress={handleClose}
              >
                Не отзывать
              </Button>
              <Button
                type="button"
                className={cn(primaryButtonClassName, 'w-full tablet-sm:w-auto')}
                isPending={isPending}
                onPress={handleConfirm}
              >
                {isPending ? 'Отзываем…' : 'Отозвать ссылку'}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal.Root>
  );
};
