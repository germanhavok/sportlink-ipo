'use client';

import type { IMe } from '@/shared/api/auth/model/types';
import { getApiErrorMessage } from '@/shared/api/errors';
import type { IEventComment } from '@/shared/api/events/model/types';
import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import { StatusBadge } from '@/shared/ui/StatusBadge';
import { EyeSlash, PersonWorker, TrashBin } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { type ReactNode, type Ref, useEffect, useRef, useState } from 'react';
import {
  COMMENT_ORGANIZER_LABEL,
  formatCommentTime,
  getCommentAuthorLabel,
  getCommentBodyLabel,
} from '../model/comments';
import { useDeleteComment } from '../model/mutations';
import { isPendingComment } from '../model/optimistic';

export interface ICommentItemProps {
  comment: IEventComment;
  eventId: number;
  /** Текущая минута; пока её нет (до монтирования), время не показывается. */
  nowMs: number | null;
  me: IMe | null;
  /** Мероприятие отменено: ни ответить, ни удалить. */
  isReadOnly: boolean;
  /** «Ответить» (только у корневых сообщений); без обработчика кнопка не показывается. */
  onReply?: () => void;
  replyButtonRef?: Ref<HTMLButtonElement>;
  onAnnounce: (text: string) => void;
  className?: string;
}

const actionButtonClassName = 'min-h-11 rounded-full px-4 text-base font-medium';

const Placeholder = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
  <p className="flex items-start gap-2 text-base leading-7 text-zinc-600 italic">
    <span className="flex h-7 shrink-0 items-center" aria-hidden="true">
      {icon}
    </span>
    {children}
  </p>
);

/** Одно сообщение: автор, время, текст или заглушка, «Ответить» и «Удалить» (с подтверждением) у своего. */
export const CommentItem = ({
  comment,
  eventId,
  nowMs,
  me,
  isReadOnly,
  onReply,
  replyButtonRef,
  onAnnounce,
  className,
}: ICommentItemProps) => {
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string>();
  const remove = useDeleteComment(eventId);
  const articleRef = useRef<HTMLElement>(null);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  // Куда вернуть фокус после смены кнопок: нажатая кнопка исчезает, и без этого фокус уходит на <body>
  const pendingFocus = useRef<'cancel' | 'delete' | 'article' | null>(null);

  const isPending = isPendingComment(comment);
  const isOwn = me !== null && comment.author.id === me.id;
  const isHidden = comment.status === 'hidden';
  const isDeleted = comment.status === 'deleted';
  const canDelete = isOwn && !isPending && !isHidden && !isDeleted && !isReadOnly;
  const canReply = !!onReply && me !== null && !isPending && !isReadOnly;
  const timeLabel = nowMs === null ? '' : formatCommentTime(comment.createdAt, nowMs);

  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    const element = { cancel: cancelButtonRef, delete: deleteButtonRef, article: articleRef }[target].current;
    // Кнопки ещё нет (после отката она появится на следующем рендере) — ждём
    if (!element) return;
    pendingFocus.current = null;
    element.focus();
  }, [isConfirmingDelete, canDelete, deleteError]);

  const askDelete = () => {
    pendingFocus.current = 'cancel';
    setIsConfirmingDelete(true);
  };

  const cancelDelete = () => {
    pendingFocus.current = 'delete';
    setIsConfirmingDelete(false);
  };

  const confirmDelete = () => {
    setDeleteError(undefined);
    // Сообщение станет заглушкой без кнопок, фокус остаётся на нём самом
    pendingFocus.current = 'article';
    remove.mutate(
      { eventId, commentId: comment.id },
      {
        onSuccess: () => onAnnounce('Сообщение удалено'),
        onError: (error) => {
          setDeleteError(getApiErrorMessage(error));
          pendingFocus.current = 'delete';
          setIsConfirmingDelete(false);
        },
      },
    );
    setIsConfirmingDelete(false);
  };

  const renderBody = () => {
    if (isHidden) {
      return <Placeholder icon={<EyeSlash width={18} height={18} />}>{getCommentBodyLabel(comment)}</Placeholder>;
    }
    if (isDeleted) {
      return <Placeholder icon={<TrashBin width={18} height={18} />}>{getCommentBodyLabel(comment)}</Placeholder>;
    }
    return (
      <p
        className={cn(
          'text-base leading-7 wrap-break-word whitespace-pre-line text-foreground',
          isPending && 'opacity-80',
        )}
      >
        {comment.body}
      </p>
    );
  };

  return (
    <article
      ref={articleRef}
      tabIndex={-1}
      data-comment-id={comment.id}
      aria-label={`Сообщение: ${getCommentAuthorLabel(comment)}`}
      className={cn('flex flex-col gap-2 rounded-2xl bg-zinc-500/5 p-4', className)}
      aria-busy={isPending || undefined}
    >
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="max-w-full min-w-0 text-base font-semibold wrap-anywhere text-foreground">
          {getCommentAuthorLabel(comment)}
          {isOwn && <span className="font-normal text-zinc-600"> (вы)</span>}
        </span>
        {comment.isOrganizer && (
          <StatusBadge tone="info" icon={PersonWorker}>
            {COMMENT_ORGANIZER_LABEL}
          </StatusBadge>
        )}
        {isPending ? (
          <span className="text-base text-zinc-600">Отправляется…</span>
        ) : // До монтирования текущая минута неизвестна: на месте времени скелетон
        timeLabel ? (
          <time dateTime={comment.createdAt} className="text-base text-zinc-600">
            {timeLabel}
          </time>
        ) : (
          <span role="status" aria-label="Загружаем время" className="inline-flex w-20">
            <Skeleton loading className="h-6 w-full rounded-lg" containerClassName="w-full" />
          </span>
        )}
      </header>
      {renderBody()}
      {deleteError && <ErrorAlert title="Не удалось удалить сообщение" message={deleteError} />}
      {(canReply || canDelete) && (
        <div className="-mb-2 flex flex-wrap items-center gap-x-2 gap-y-1">
          {canReply && (
            <Button
              ref={replyButtonRef}
              type="button"
              variant="ghost"
              className={actionButtonClassName}
              aria-label={`Ответить: ${getCommentAuthorLabel(comment)}`}
              onPress={onReply}
            >
              Ответить
            </Button>
          )}
          {canDelete &&
            (isConfirmingDelete ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1" role="group" aria-label="Удалить сообщение?">
                <span className="text-base font-medium text-foreground">Удалить сообщение?</span>
                <Button
                  type="button"
                  variant="danger"
                  className={actionButtonClassName}
                  isPending={remove.isPending}
                  onPress={confirmDelete}
                >
                  Да, удалить
                </Button>
                <Button
                  ref={cancelButtonRef}
                  type="button"
                  variant="ghost"
                  className={actionButtonClassName}
                  onPress={cancelDelete}
                >
                  Не удалять
                </Button>
              </div>
            ) : (
              <Button
                ref={deleteButtonRef}
                type="button"
                variant="ghost"
                className={actionButtonClassName}
                onPress={askDelete}
              >
                Удалить
              </Button>
            ))}
        </div>
      )}
    </article>
  );
};
