'use client';

import { getApiErrorDetails } from '@/shared/api/errors';
import type { IOrganizerParticipation } from '@/shared/api/events/api/getEventParticipations';
import { getPostRemoveParticipationMutationOptions } from '@/shared/api/events/api/postRemoveParticipation';
import { getOrganizerErrorMessage } from '@/shared/api/events/model/organizerErrors';
import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button, Description, FieldError, Label, Modal, TextArea, TextField } from '@heroui/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { REMOVE_REASON_MIN_LENGTH, removeReasonSchema } from '../model/removeBanSchema';

const REASON_MAX_LENGTH = 500;

export interface IRemoveModalProps {
  eventId: number;
  /** Подтверждённый участник, которого исключаем; `null` — окно закрыто. */
  participation: IOrganizerParticipation | null;
  onClose: () => void;
  /** Вызывается после успешного исключения, когда окно уже закрыто. */
  onRemoved?: (participation: IOrganizerParticipation) => void;
}

/**
 * Окно исключения участника: причина 5..500 символов обязательна, участник увидит её в статусе
 * и уведомлении. После исключения участник может записаться заново — если не заблокирован.
 */
export const RemoveModal = ({ eventId, participation, onClose, onRemoved }: IRemoveModalProps) => {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  // Пока окно закрывается, показываем последнего участника, а не пустое окно.
  const [shown, setShown] = useState(participation);
  if (participation !== null && participation !== shown) {
    setShown(participation);
  }
  const { mutate, isPending, error, reset } = useMutation(getPostRemoveParticipationMutationOptions(queryClient));

  const validation = removeReasonSchema.safeParse(reason);
  const canSubmit = validation.success && !isPending;

  const handleClose = () => {
    if (isPending) return;
    onClose();
    setReason('');
    reset();
  };

  const handleConfirm = () => {
    if (!participation || !canSubmit) return;
    mutate(
      { eventId, participationId: participation.id, reason: validation.data },
      {
        onSuccess: () => {
          handleClose();
          onRemoved?.(participation);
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
                Исключить участника?
              </Modal.Heading>
            </Modal.Header>
            <Modal.Body className="flex flex-col gap-4">
              <p className="text-body-large font-medium wrap-break-word text-foreground">{shown?.user.name}</p>
              <p className="text-base text-zinc-700">
                Участник получит уведомление с причиной и сможет записаться заново. Если записываться заново нельзя —
                заблокируйте его после исключения.
              </p>
              <TextField
                value={reason}
                onChange={setReason}
                isDisabled={isPending}
                isInvalid={!validation.success && reason.trim().length > 0}
                maxLength={REASON_MAX_LENGTH}
              >
                <Label>Причина</Label>
                <TextArea
                  rows={3}
                  placeholder={`Минимум ${REMOVE_REASON_MIN_LENGTH} символов. Её увидит участник`}
                  aria-describedby="remove-reason-hint"
                />
                <Description id="remove-reason-hint">
                  {reason.trim().length < REMOVE_REASON_MIN_LENGTH
                    ? `Напишите причину — минимум ${REMOVE_REASON_MIN_LENGTH} символов, максимум ${REASON_MAX_LENGTH}.`
                    : `${reason.length} из ${REASON_MAX_LENGTH}`}
                </Description>
                <FieldError>{!validation.success ? validation.error.issues[0].message : ''}</FieldError>
              </TextField>
              {error && (
                <ErrorAlert message={getOrganizerErrorMessage(error, 'remove')} details={getApiErrorDetails(error)} />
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
                isDisabled={!canSubmit && !isPending}
                onPress={handleConfirm}
              >
                {isPending ? 'Исключаем…' : 'Исключить'}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal.Root>
  );
};
