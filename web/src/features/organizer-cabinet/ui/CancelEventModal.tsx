'use client';

import type { IEvent } from '@/entities/event';
import { getApiErrorDetails } from '@/shared/api/errors';
import { getPostCancelEventMutationOptions } from '@/shared/api/events/api/postCancelEvent';
import { getOrganizerErrorMessage } from '@/shared/api/events/model/organizerErrors';
import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Alert, Button, Label, Modal, TextArea, TextField } from '@heroui/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useCancelEventModalStore } from '../model/cancelEventModalStore';

export const CANCEL_EVENT_WARNING = 'Отменить мероприятие нельзя вернуть, участники получат уведомление';

const REASON_MAX_LENGTH = 500;

export interface ICancelEventModalProps {
  /** Актуальная карточка: после 412 она перечитывается, и повторное нажатие уходит уже с новой версией. */
  event: IEvent;
  /** Вызывается после успешной отмены, когда окно уже закрыто. */
  onCancelled?: () => void;
}

/** Окно подтверждения отмены: причина необязательна, действие необратимо. Монтируется один раз на странице управления. */
export const CancelEventModal = ({ event, onCancelled }: ICancelEventModalProps) => {
  const openedId = useCancelEventModalStore((store) => store.eventId);
  const warningId = useId();
  const close = useCancelEventModalStore((store) => store.close);
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const { mutate, isPending, error, reset } = useMutation(getPostCancelEventMutationOptions(queryClient));

  const handleClose = () => {
    if (isPending) return;
    close();
    setReason('');
    reset();
  };

  const handleConfirm = () => {
    mutate(
      { eventId: event.id, version: event.version, reason },
      {
        onSuccess: () => {
          handleClose();
          onCancelled?.();
        },
      },
    );
  };

  return (
    <Modal.Root isOpen={openedId === event.id} onOpenChange={(open) => !open && handleClose()}>
      <Modal.Backdrop className="bg-foreground/30">
        <Modal.Container placement="center">
          <Modal.Dialog
            role="alertdialog"
            aria-describedby={warningId}
            className="w-full max-w-120 rounded-xl bg-background p-6 tablet-sm:p-8"
          >
            <Modal.CloseTrigger aria-label="Закрыть" className="end-1.5 top-1.5 size-11 min-w-11" />
            <Modal.Header>
              <Modal.Heading className="pe-8 text-title! font-semibold text-foreground">
                Отменить мероприятие?
              </Modal.Heading>
            </Modal.Header>
            <Modal.Body className="flex flex-col gap-4">
              <p className="text-body-large font-medium wrap-break-word text-foreground">{event.title}</p>
              <Alert status="warning" className="w-full" id={warningId}>
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Description className="text-base">{CANCEL_EVENT_WARNING}</Alert.Description>
                </Alert.Content>
              </Alert>
              <TextField value={reason} onChange={setReason} isDisabled={isPending} maxLength={REASON_MAX_LENGTH}>
                <Label>Причина отмены (необязательно)</Label>
                <TextArea rows={3} placeholder="Например, из-за погоды. Её увидят участники" />
              </TextField>
              {error && (
                <ErrorAlert message={getOrganizerErrorMessage(error, 'cancel')} details={getApiErrorDetails(error)} />
              )}
            </Modal.Body>
            <Modal.Footer className="mt-2 flex flex-col-reverse gap-3 tablet-sm:flex-row tablet-sm:justify-end">
              <Button
                type="button"
                className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto')}
                isDisabled={isPending}
                onPress={handleClose}
              >
                Не отменять
              </Button>
              <Button
                type="button"
                className={cn(primaryButtonClassName, 'w-full tablet-sm:w-auto')}
                isPending={isPending}
                onPress={handleConfirm}
              >
                {isPending ? 'Отменяем…' : 'Отменить мероприятие'}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal.Root>
  );
};
