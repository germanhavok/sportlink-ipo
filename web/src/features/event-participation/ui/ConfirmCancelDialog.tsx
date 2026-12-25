'use client';

import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button, Modal } from '@heroui/react';

export type IConfirmCancelKind = 'cancel' | 'withdraw' | 'leave_waitlist';

export interface IConfirmCancelDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  kind: IConfirmCancelKind;
  isPending: boolean;
  errorMessage?: string;
  onConfirm: () => void;
}

interface IDialogTexts {
  title: string;
  description: string;
  confirm: string;
  pending: string;
  dismiss: string;
}

const TEXTS: Record<IConfirmCancelKind, IDialogTexts> = {
  cancel: {
    title: 'Отменить запись?',
    description: 'Вы освободите место. Записаться снова можно, пока мероприятие не началось.',
    confirm: 'Да, отменить запись',
    pending: 'Отменяем…',
    dismiss: 'Оставить запись',
  },
  withdraw: {
    title: 'Отозвать заявку?',
    description: 'Организатор больше не увидит вашу заявку. Подать новую можно, пока мероприятие не началось.',
    confirm: 'Да, отозвать',
    pending: 'Отзываем…',
    dismiss: 'Оставить заявку',
  },
  leave_waitlist: {
    title: 'Выйти из листа ожидания?',
    description: 'Вы потеряете своё место в очереди. Встать в неё снова можно, пока мероприятие не началось.',
    confirm: 'Да, выйти',
    pending: 'Выходим…',
    dismiss: 'Остаться в листе',
  },
};

const destructiveButtonClassName = cn(
  secondaryButtonClassName,
  'border-danger bg-danger-soft text-danger-soft-foreground hover:bg-danger-soft-hover',
);

/** Подтверждение отмены записи, отзыва заявки или выхода из листа ожидания. */
export const ConfirmCancelDialog = ({
  isOpen,
  onOpenChange,
  kind,
  isPending,
  errorMessage,
  onConfirm,
}: IConfirmCancelDialogProps) => {
  const texts = TEXTS[kind];

  return (
    <Modal.Root isOpen={isOpen} onOpenChange={(open) => (isPending && !open ? undefined : onOpenChange(open))}>
      <Modal.Backdrop className="bg-foreground/30" isDismissable={!isPending}>
        <Modal.Container placement="center">
          <Modal.Dialog className="w-full max-w-110 rounded-xl bg-background p-6 tablet-sm:p-8">
            <Modal.CloseTrigger aria-label="Закрыть" isDisabled={isPending} className="size-11 min-w-11" />
            <Modal.Header className="flex flex-col gap-2 pe-8">
              <Modal.Heading className="text-subtitle font-semibold text-foreground tablet-sm:text-title">
                {texts.title}
              </Modal.Heading>
              <p className="text-body-large text-zinc-700">{texts.description}</p>
            </Modal.Header>
            <Modal.Body className="mt-5 flex flex-col gap-5">
              {errorMessage && <ErrorAlert message={errorMessage} />}
              <div className="flex flex-col gap-3 tablet-sm:flex-row">
                <Button
                  type="button"
                  className={cn(destructiveButtonClassName, 'w-full tablet-sm:w-auto')}
                  isPending={isPending}
                  onPress={onConfirm}
                >
                  {isPending ? texts.pending : texts.confirm}
                </Button>
                <Button
                  type="button"
                  className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto')}
                  isDisabled={isPending}
                  onPress={() => onOpenChange(false)}
                >
                  {texts.dismiss}
                </Button>
              </div>
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal.Root>
  );
};
