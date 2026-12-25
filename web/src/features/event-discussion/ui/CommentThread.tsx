'use client';

import type { IMe } from '@/shared/api/auth/model/types';
import { useEffect, useRef, useState } from 'react';
import type { IDiscussionThread } from '../model/comments';
import { getCommentAuthorLabel } from '../model/comments';
import { isPendingComment } from '../model/optimistic';
import { CommentForm, type ICommentSentInfo } from './CommentForm';
import { CommentItem } from './CommentItem';

export interface ICommentThreadProps {
  thread: IDiscussionThread;
  eventId: number;
  nowMs: number | null;
  me: IMe | null;
  isReadOnly: boolean;
  organizerUserId?: number;
  onSent: (info: ICommentSentInfo, kind: 'reply') => void;
  onAnnounce: (text: string) => void;
}

/** Вопрос с ответами: ответы сдвинуты на один уровень, форма ответа раскрывается под ними. */
export const CommentThread = ({
  thread,
  eventId,
  nowMs,
  me,
  isReadOnly,
  organizerUserId,
  onSent,
  onAnnounce,
}: ICommentThreadProps) => {
  const [isReplying, setIsReplying] = useState(false);
  const replyButtonRef = useRef<HTMLButtonElement>(null);
  const shouldRestoreFocus = useRef(false);
  const { root, replies } = thread;

  // Форма закрылась — кнопка «Ответить» появилась снова, возвращаем на неё фокус
  useEffect(() => {
    if (!isReplying && shouldRestoreFocus.current) {
      shouldRestoreFocus.current = false;
      replyButtonRef.current?.focus();
    }
  }, [isReplying]);

  const closeReply = () => {
    shouldRestoreFocus.current = true;
    setIsReplying(false);
  };

  return (
    <div className="flex flex-col gap-3">
      <CommentItem
        comment={root}
        eventId={eventId}
        nowMs={nowMs}
        me={me}
        isReadOnly={isReadOnly}
        onReply={isReplying || isPendingComment(root) ? undefined : () => setIsReplying(true)}
        replyButtonRef={replyButtonRef}
        onAnnounce={onAnnounce}
      />
      {(replies.length > 0 || (isReplying && me)) && (
        <div className="ml-3 flex flex-col gap-3 border-l-2 border-zinc-300 pl-3 tablet-md:ml-6 tablet-md:pl-5">
          {replies.length > 0 && (
            <ol className="flex flex-col gap-3" aria-label={`Ответы: ${getCommentAuthorLabel(root)}`}>
              {replies.map((reply) => (
                <li key={reply.id}>
                  <CommentItem
                    comment={reply}
                    eventId={eventId}
                    nowMs={nowMs}
                    me={me}
                    isReadOnly={isReadOnly}
                    onAnnounce={onAnnounce}
                  />
                </li>
              ))}
            </ol>
          )}
          {isReplying && me && (
            <CommentForm
              eventId={eventId}
              me={me}
              parentId={root.id}
              organizerUserId={organizerUserId}
              label={`Ваш ответ: ${getCommentAuthorLabel(root)}`}
              placeholder="Напишите ответ"
              submitLabel="Отправить ответ"
              autoFocus
              onSent={(info) => {
                onSent(info, 'reply');
                closeReply();
              }}
              onCancel={closeReply}
            />
          )}
        </div>
      )}
    </div>
  );
};
