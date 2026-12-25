'use client';

import { getApiErrorDetails } from '@/shared/api/errors';
import type { IOrganizerParticipation } from '@/shared/api/events/api/getEventParticipations';
import { getPostRejectParticipationMutationOptions } from '@/shared/api/events/api/postRejectParticipation';
import { getOrganizerErrorMessage } from '@/shared/api/events/model/organizerErrors';
import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button, Label, Modal, TextArea, TextField } from '@heroui/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

const REASON_MAX_LENGTH = 500;

export interface IRejectModalProps {
  eventId: number;
  /** Заявка, по которой принимается решение; `null` — окно закрыто. */
  application: IOrganizerParticipation | null;
  onClose: () => void;
  /** Вызывается после успешного отказа, когда окно уже закрыто. */
  onRejected?: (application: IOrganizerParticipation) => void;
}

/** Окно отказа по заявке: причина необязательна и уходит участнику. Пока запрос идёт, окно не закрывается. */
export const RejectModal = ({ eventId, application, onClose, onRejected }: IRejectModalProps) => {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  // Пока окно закрывается, показываем последнюю заявку, а не пустое окно.
  const [shown, setShown] = useState(application);
  if (application !== null && application !== shown) {
    setShown(application);
  }
  const { mutate, isPending, error, reset } = useMutation(getPostRejectParticipationMutationOptions(queryClient));

  const handleClose = () => {
    if (isPending) return;
    onClose();
    setReason('');
    reset();
  };

  const handleConfirm = () => {
    if (!application || isPending) return;
    mutate(
      { eventId, participationId: application.id, reason },
      {
        onSuccess: () => {
          handleClose();
          onRejected?.(application);
        },
      },
    );
  };

  return (
    <Modal.Root isOpen={application !== null} onOpenChange={(open) => !open && handleClose()}>
      <Modal.Backdrop className="bg-foreground/30">
        <Modal.Container placement="center">
          <Modal.Dialog className="w-full max-w-120 rounded-xl bg-background p-6 tablet-sm:p-8">
            <Modal.CloseTrigger
              aria-label="Закрыть"
              isDisabled={isPending}
              className="end-1.5 top-1.5 size-11 min-w-11"
            />
            <Modal.Header>
              <Modal.Heading className="pe-8 text-title! font-semibold text-foreground">
                Отклонить заявку?
              </Modal.Heading>
            </Modal.Header>
            <Modal.Body className="flex flex-col gap-4">
              <p className="text-body-large font-medium wrap-break-word text-foreground">{shown?.user.name}</p>
              <p className="text-base text-zinc-700">Участник получит уведомление об отказе.</p>
              <TextField value={reason} onChange={setReason} isDisabled={isPending} maxLength={REASON_MAX_LENGTH}>
                <Label>Причина (необязательно)</Label>
                <TextArea rows={3} placeholder="Например, нужен другой уровень подготовки. Её увидит участник" />
              </TextField>
              {error && (
                <ErrorAlert message={getOrganizerErrorMessage(error, 'reject')} details={getApiErrorDetails(error)} />
              )}
            </Modal.Body>
            <Modal.Footer className="mt-2 flex flex-col-reverse gap-3 tablet-sm:flex-row tablet-sm:justify-end">
              <Button
                type="button"
                className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto')}
                isDisabled={isPending}
                onPress={handleClose}
              >
                Назад
              </Button>
              <Button
                type="button"
                className={cn(primaryButtonClassName, 'w-full tablet-sm:w-auto')}
                isPending={isPending}
                onPress={handleConfirm}
              >
                {isPending ? 'Отклоняем…' : 'Отклонить заявку'}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal.Root>
  );
};
