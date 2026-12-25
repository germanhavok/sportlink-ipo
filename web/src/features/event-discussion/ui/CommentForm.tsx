'use client';

import type { IMe } from '@/shared/api/auth/model/types';
import { getApiErrorMessage } from '@/shared/api/errors';
import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { FormTextAreaInput } from '@/shared/ui/form/ui/TextAreaInput';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { COMMENT_MAX_LENGTH } from '../model/comments';
import { type ISendContext, useSendComment } from '../model/mutations';
import { commentFormInitialValues, commentFormResolver, type ICommentFormValues } from '../model/schema';

export interface ICommentSentInfo {
  /** `false`, если новое сообщение в конце обсуждения и появится после «Показать ещё». */
  isShown: boolean;
}

export interface ICommentFormProps {
  eventId: number;
  me: IMe;
  /** Корневое сообщение, на которое отвечаем; без него форма — новый вопрос. */
  parentId?: number;
  organizerUserId?: number;
  label: string;
  placeholder: string;
  submitLabel: string;
  /** Для ответа: сразу поставить курсор в поле. */
  autoFocus?: boolean;
  onSent: (info: ICommentSentInfo) => void;
  /** Для ответа: «Отмена» (недоступна, пока сообщение уходит на сервер). */
  onCancel?: () => void;
  className?: string;
}

/** Форма вопроса или ответа: текст возвращается в поле, если сервер отказал. */
export const CommentForm = ({
  eventId,
  me,
  parentId,
  organizerUserId,
  label,
  placeholder,
  submitLabel,
  autoFocus = false,
  onSent,
  onCancel,
  className,
}: ICommentFormProps) => {
  const form = useForm<ICommentFormValues>({
    resolver: commentFormResolver,
    defaultValues: commentFormInitialValues,
  });
  const send = useSendComment(eventId, me, organizerUserId);
  const [sendError, setSendError] = useState<string>();
  const { setFocus } = form;

  const body = useWatch({ control: form.control, name: 'body' }) ?? '';
  const length = body.trim().length;
  const overBy = length - COMMENT_MAX_LENGTH;
  // Для скринридера: текст меняется только у границ, а не с каждой буквой
  const limitNotice =
    overBy > 0
      ? 'Лимит превышен'
      : length >= COMMENT_MAX_LENGTH * 0.9
        ? `Близко к лимиту в ${COMMENT_MAX_LENGTH} символов`
        : '';

  useEffect(() => {
    if (autoFocus) setFocus('body');
  }, [autoFocus, setFocus]);

  const submit = form.handleSubmit(({ body: value }) => {
    if (send.isPending) return;
    const text = value.trim();
    setSendError(undefined);
    // Поле очищается сразу, сообщение уже в списке; если сервер откажет, текст вернётся
    form.reset(commentFormInitialValues);
    send.mutate(
      { eventId, body: text, parentId },
      {
        onSuccess: (_saved, _variables, context) => {
          onSent({ isShown: (context as ISendContext | undefined)?.optimisticId != null });
        },
        onError: (error) => {
          form.reset({ body: text });
          setSendError(getApiErrorMessage(error));
          setFocus('body');
        },
      },
    );
  });

  return (
    <form className={cn('flex flex-col gap-3', className)} onSubmit={submit} noValidate>
      <FormTextAreaInput
        control={form.control}
        name="body"
        label={label}
        placeholder={placeholder}
        description={overBy > 0 ? `Лишних символов: ${overBy}` : `${length} / ${COMMENT_MAX_LENGTH}`}
        rows={parentId === undefined ? 4 : 3}
      />
      <p role="status" className="sr-only">
        {limitNotice}
      </p>
      {sendError && <ErrorAlert title="Сообщение не отправлено" message={sendError} />}
      <div className="flex flex-wrap justify-end gap-3">
        {onCancel && (
          <Button type="button" className={secondaryButtonClassName} isDisabled={send.isPending} onPress={onCancel}>
            Отмена
          </Button>
        )}
        <Button type="submit" className={primaryButtonClassName} isPending={send.isPending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
};
