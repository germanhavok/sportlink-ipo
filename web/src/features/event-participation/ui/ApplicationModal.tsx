'use client';

import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { FormTextAreaInput } from '@/shared/ui/form/ui/TextAreaInput';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button, Modal } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
  APPLICATION_TEXT_MAX_LENGTH,
  applicationFormInitialValues,
  applicationFormSchema,
  buildJoinPayload,
  type IApplicationFormValues,
} from '../model/applicationSchema';
import type { IJoinPayload } from '../model/types';

export interface IApplicationModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'apply' | 'join';
  /** Вопрос организатора к заявке; пустой или `null` — поле ответа не показываем. */
  question?: string | null;
  isPending: boolean;
  errorMessage?: string;
  onSubmit: (payload: IJoinPayload) => void;
}

const counterText = (length: number) =>
  length > APPLICATION_TEXT_MAX_LENGTH
    ? `${length} из ${APPLICATION_TEXT_MAX_LENGTH}: лишних символов — ${length - APPLICATION_TEXT_MAX_LENGTH}`
    : `${length} из ${APPLICATION_TEXT_MAX_LENGTH}`;

/** Окно заявки (или записи с сообщением): необязательное сообщение и ответ на вопрос организатора. */
export const ApplicationModal = ({
  isOpen,
  onOpenChange,
  mode,
  question,
  isPending,
  errorMessage,
  onSubmit,
}: IApplicationModalProps) => {
  const form = useForm<IApplicationFormValues>({
    defaultValues: applicationFormInitialValues,
    resolver: zodResolver(applicationFormSchema),
  });
  const { reset } = form;
  const [message, answer] = useWatch({ control: form.control, name: ['message', 'answer'] });
  const questionText = question?.trim() ?? '';

  // При каждом открытии — чистая форма.
  useEffect(() => {
    if (isOpen) {
      reset(applicationFormInitialValues);
    }
  }, [isOpen, reset]);

  const submit = form.handleSubmit((values) => onSubmit(buildJoinPayload(values)));
  const submitLabel = mode === 'apply' ? 'Подать заявку' : 'Записаться';
  const pendingLabel = mode === 'apply' ? 'Отправляем…' : 'Записываем…';

  return (
    <Modal.Root isOpen={isOpen} onOpenChange={(open) => (isPending && !open ? undefined : onOpenChange(open))}>
      <Modal.Backdrop className="bg-foreground/30" isDismissable={!isPending}>
        <Modal.Container placement="center">
          <Modal.Dialog className="w-full max-w-140 rounded-xl bg-background p-6 tablet-sm:p-8">
            <Modal.CloseTrigger aria-label="Закрыть" isDisabled={isPending} className="size-11 min-w-11" />
            <Modal.Header className="flex flex-col gap-2 pe-8">
              <Modal.Heading className="text-subtitle font-semibold text-foreground tablet-sm:text-title">
                {mode === 'apply' ? 'Заявка на участие' : 'Запись на мероприятие'}
              </Modal.Heading>
              <p className="text-body-large text-zinc-700">
                {mode === 'apply'
                  ? 'Организатор рассмотрит заявку и ответит вам. Все поля можно оставить пустыми.'
                  : questionText
                    ? 'Организатор задал вопрос. Ответ и сообщение необязательны.'
                    : 'Можно написать организатору пару слов. Это необязательно.'}
              </p>
            </Modal.Header>
            <Modal.Body className="mt-5">
              <form noValidate className="flex flex-col gap-5" onSubmit={(event) => void submit(event)}>
                {errorMessage && <ErrorAlert message={errorMessage} />}
                {/* Лимит объявляется диктору только при превышении, а не на каждый набранный символ */}
                <p className="sr-only" role="status">
                  {(message?.length ?? 0) > APPLICATION_TEXT_MAX_LENGTH ||
                  (answer?.length ?? 0) > APPLICATION_TEXT_MAX_LENGTH
                    ? `Превышен лимит в ${APPLICATION_TEXT_MAX_LENGTH} символов`
                    : ''}
                </p>
                {questionText && (
                  <FormTextAreaInput<IApplicationFormValues>
                    name="answer"
                    control={form.control}
                    label={questionText}
                    rows={4}
                    description={counterText(answer?.length ?? 0)}
                  />
                )}
                <FormTextAreaInput<IApplicationFormValues>
                  name="message"
                  control={form.control}
                  label="Сообщение организатору"
                  placeholder="Например, расскажите о себе"
                  rows={4}
                  description={counterText(message?.length ?? 0)}
                />
                <div className="flex flex-col gap-3 tablet-sm:flex-row">
                  <Button
                    type="submit"
                    className={cn(primaryButtonClassName, 'w-full tablet-sm:w-auto')}
                    isPending={isPending}
                  >
                    {isPending ? pendingLabel : submitLabel}
                  </Button>
                  <Button
                    type="button"
                    className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto')}
                    isDisabled={isPending}
                    onPress={() => onOpenChange(false)}
                  >
                    Отмена
                  </Button>
                </div>
              </form>
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal.Root>
  );
};
