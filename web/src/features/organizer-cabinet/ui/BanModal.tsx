'use client';

import { getApiErrorDetails } from '@/shared/api/errors';
import { getPutBanEventUserMutationOptions } from '@/shared/api/events/api/eventBans';
import type { IOrganizerParticipation } from '@/shared/api/events/api/getEventParticipations';
import { getOrganizerErrorMessage } from '@/shared/api/events/model/organizerErrors';
import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button, Label, Modal, TextArea, TextField } from '@heroui/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

const REASON_MAX_LENGTH = 500;

export interface IBanModalProps {
  eventId: number;
  /** Участник, которого блокируем; `null` — окно закрыто. */
  participation: IOrganizerParticipation | null;
  onClose: () => void;
  /** Вызывается после успешной блокировки, когда окно уже закрыто. */
  onBanned?: (participation: IOrganizerParticipation) => void;
}

/**
 * Окно блокировки записи на мероприятии: причина необязательна. Активная запись исключается
 * автоматически; после блокировки участник не сможет записаться, пока организатор не разблокирует.
 */
export const BanModal = ({ eventId, participation, onClose, onBanned }: IBanModalProps) => {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  // Пока окно закрывается, показываем последнего участника, а не пустое окно.
  const [shown, setShown] = useState(participation);
  if (participation !== null && participation !== shown) {
    setShown(participation);
  }
  const { mutate, isPending, error, reset } = useMutation(getPutBanEventUserMutationOptions(queryClient));

  const handleClose = () => {
    if (isPending) return;
    onClose();
    setReason('');
    reset();
  };

  const handleConfirm = () => {
    if (!participation || isPending) return;
    mutate(
      { eventId, userId: participation.user.id, reason },
      {
        onSuccess: () => {
          handleClose();
          onBanned?.(participation);
        },
      },
    );
  };

  return (
    <Modal.Root isOpen={participation !== null} onOpenChange={(open) => !open && handleClose()}>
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
                Заблокировать запись на мероприятие?
              </Modal.Heading>
            </Modal.Header>
            <Modal.Body className="flex flex-col gap-4">
              <p className="text-body-large font-medium wrap-break-word text-foreground">{shown?.user.name}</p>
              <p className="text-base text-zinc-700">
                Участник не сможет записаться на это мероприятие, пока вы его не разблокируете. Текущая запись будет
                исключена, участник получит уведомление.
              </p>
              <TextField value={reason} onChange={setReason} isDisabled={isPending} maxLength={REASON_MAX_LENGTH}>
                <Label>Причина (необязательно)</Label>
                <TextArea rows={3} placeholder="Например, повторное нарушение правил. Её увидит участник" />
              </TextField>
              {error && (
                <ErrorAlert message={getOrganizerErrorMessage(error, 'ban')} details={getApiErrorDetails(error)} />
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
                {isPending ? 'Блокируем…' : 'Заблокировать'}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal.Root>
  );
};
