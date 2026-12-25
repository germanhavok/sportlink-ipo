'use client';

import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorMessage } from '@/shared/api/errors';
import { getEventCommentsInfiniteQueryOptions } from '@/shared/api/events/api/getEventComments';
import { cn } from '@/shared/lib/cn';
import { pluralRu } from '@/shared/lib/plural';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import { StatusBadge } from '@/shared/ui/StatusBadge';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Lock } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { groupComments } from '../model/comments';
import { useNowMs } from '../model/useNowMs';
import { CommentForm, type ICommentSentInfo } from './CommentForm';
import { CommentThread } from './CommentThread';
import { GuestPrompt } from './GuestPrompt';

export interface IEventDiscussionProps {
  eventId: number;
  /** Мероприятие отменено: обсуждение остаётся для чтения. */
  isCancelled: boolean;
  isReadOnly?: boolean;
  /**
   * Id аккаунта организатора (`event.organizer.id`): по нему своё новое сообщение сразу получает отметку «Организатор».
   * Для чужих сообщений отметка приходит с сервера (`isOrganizer`).
   */
  organizerUserId?: number;
  /** Уровень заголовка: на странице мероприятия `h2`, в боковой панели календаря `h3`. */
  headingLevel?: 'h2' | 'h3';
  /** Боковая панель календаря закрывается перед окном входа. */
  onBeforeLogin?: () => void;
  className?: string;
}

interface INotice {
  /** Номер сообщения: одинаковый текст подряд всё равно озвучивается заново. */
  id: number;
  text: string;
  /** Видимое сообщение, а не только озвучивание скринридером. */
  isVisible: boolean;
}

const MESSAGES_FORMS = ['сообщение', 'сообщения', 'сообщений'] as const;
/** После «из»: «из 21 сообщения». */
const MESSAGES_GENITIVE_FORMS = ['сообщения', 'сообщений', 'сообщений'] as const;

/** Заглушка списка: карточки сообщений (автор и дата, две строки текста) по форме `CommentItem`. */
const DiscussionListSkeleton = ({ count = 3, label = 'Загружаем обсуждение' }: { count?: number; label?: string }) => (
  <div className="flex w-full flex-col gap-4" role="status" aria-busy="true" aria-label={label}>
    {Array.from({ length: count }, (_, index) => (
      <div key={index} className="flex flex-col gap-2 rounded-2xl bg-zinc-500/5 p-4">
        <div className="flex items-center gap-3">
          <Skeleton loading className="h-6 w-32 rounded-lg" containerClassName="w-32" />
          <Skeleton loading className="h-6 w-24 rounded-lg" containerClassName="w-24" />
        </div>
        <Skeleton loading className="h-6 w-full rounded-lg" />
        <Skeleton loading className="h-6 w-2/3 rounded-lg" />
      </div>
    ))}
  </div>
);

/** Заглушка формы вопроса, пока неизвестно, вошёл ли пользователь: подпись, поле на 4 строки, кнопка. */
const ComposerSkeleton = () => (
  <div className="flex flex-col gap-3" role="status" aria-busy="true" aria-label="Загружаем форму вопроса">
    <Skeleton loading className="h-6 w-28 rounded-lg" containerClassName="w-28" />
    <Skeleton loading className="h-32 w-full rounded-(--sl-radius-control)" />
    <Skeleton loading className="h-11 w-44 rounded-full" containerClassName="self-end" />
  </div>
);

/** Рендерит вопросы и ответы участникам и организатору; закрытое обсуждение доступно только для чтения. */
export const EventDiscussion = ({
  eventId,
  isCancelled,
  isReadOnly = false,
  organizerUserId,
  headingLevel = 'h2',
  onBeforeLogin,
  className,
}: IEventDiscussionProps) => {
  const headingId = useId();
  const isClosed = isCancelled || isReadOnly;
  const Heading = headingLevel;
  const query = useInfiniteQuery(getEventCommentsInfiniteQueryOptions(eventId));
  const me = useQuery(getMeQueryOptions());
  const nowMs = useNowMs();
  const [notice, setNotice] = useState<INotice>();
  const noticeCount = useRef(0);
  const listRef = useRef<HTMLOListElement>(null);
  // Сколько сообщений было до «Показать ещё»: первое из подгруженных получает фокус, иначе он теряется вместе с кнопкой
  const focusFromIndex = useRef<number | null>(null);

  const showNotice = (text: string, isVisible: boolean) => {
    noticeCount.current += 1;
    setNotice({ id: noticeCount.current, text, isVisible });
  };
  const announce = (text: string) => showNotice(text, false);
  const handleSent = (info: ICommentSentInfo, kind: 'question' | 'reply') => {
    const sent = kind === 'question' ? 'Вопрос отправлен' : 'Ответ отправлен';
    if (info.isShown) {
      showNotice(sent, false);
    } else {
      showNotice(`${sent}. Он в конце обсуждения: нажмите «Показать ещё».`, true);
    }
  };

  const pages = query.data?.pages;
  const items = useMemo(() => pages?.flatMap((page) => page.items) ?? [], [pages]);
  const threads = groupComments(items);
  const total = pages?.at(-1)?.total ?? items.length;

  useEffect(() => {
    const from = focusFromIndex.current;
    if (from === null || items.length <= from) return;
    focusFromIndex.current = null;
    listRef.current?.querySelector<HTMLElement>(`[data-comment-id="${items[from].id}"]`)?.focus();
  }, [items]);

  const loadMore = async () => {
    focusFromIndex.current = items.length;
    const result = await query.fetchNextPage();
    const added = result.data?.pages.flatMap((page) => page.items).length ?? 0;
    if (added <= items.length) {
      focusFromIndex.current = null;
      return;
    }
    announce(`Загружено: ${added - items.length} ${pluralRu(added - items.length, MESSAGES_FORMS)}`);
  };

  const renderList = () => {
    if (!pages) {
      if (query.isError) {
        return (
          <div className="flex flex-col items-start gap-3">
            <ErrorAlert title="Не удалось загрузить обсуждение" message={getApiErrorMessage(query.error)} />
            <Button type="button" className={secondaryButtonClassName} onPress={() => void query.refetch()}>
              Попробовать ещё раз
            </Button>
          </div>
        );
      }
      return <DiscussionListSkeleton />;
    }

    if (threads.length === 0) {
      return (
        <p className="rounded-2xl border border-dashed border-zinc-300 p-4 text-base text-zinc-600">
          {isClosed ? 'В обсуждении не было сообщений.' : 'Вопросов пока нет. Спросите организатора первым.'}
        </p>
      );
    }

    return (
      <>
        <ol ref={listRef} className="flex flex-col gap-4" aria-label="Сообщения обсуждения">
          {threads.map((thread) => (
            <li key={thread.root.id}>
              <CommentThread
                thread={thread}
                eventId={eventId}
                nowMs={nowMs}
                me={me.data ?? null}
                isReadOnly={isClosed}
                organizerUserId={organizerUserId}
                onSent={handleSent}
                onAnnounce={announce}
              />
            </li>
          ))}
        </ol>
        {(query.hasNextPage || query.isFetchNextPageError) && (
          <div className="flex flex-col items-start gap-3">
            {query.isFetchNextPageError && (
              <ErrorAlert title="Не удалось загрузить ещё" message={getApiErrorMessage(query.error)} />
            )}
            <p className="text-base text-zinc-600">
              Показано {items.length} из {total} {pluralRu(total, MESSAGES_GENITIVE_FORMS)}
            </p>
            {query.isFetchingNextPage && <DiscussionListSkeleton count={2} label="Загружаем ещё сообщения" />}
            <Button
              type="button"
              className={secondaryButtonClassName}
              isPending={query.isFetchingNextPage}
              onPress={() => void loadMore()}
            >
              Показать ещё
            </Button>
          </div>
        )}
      </>
    );
  };

  const renderComposer = () => {
    if (isClosed) {
      return (
        <div className="flex flex-col items-start gap-2">
          <StatusBadge tone="neutral" icon={Lock}>
            Обсуждение закрыто
          </StatusBadge>
          <p className="text-base text-zinc-600">
            {isCancelled
              ? 'Мероприятие отменено, новые сообщения не принимаются.'
              : 'Мероприятие не опубликовано, новые сообщения не принимаются.'}
          </p>
        </div>
      );
    }
    if (me.isPending) {
      return <ComposerSkeleton />;
    }
    if (me.isError) {
      return (
        <div className="flex flex-col items-start gap-3">
          <ErrorAlert title="Не удалось проверить аккаунт" message={getApiErrorMessage(me.error)} />
          <Button type="button" className={secondaryButtonClassName} onPress={() => void me.refetch()}>
            Попробовать ещё раз
          </Button>
        </div>
      );
    }
    if (!me.data) {
      return <GuestPrompt onBeforeLogin={onBeforeLogin} />;
    }
    return (
      <CommentForm
        eventId={eventId}
        me={me.data}
        organizerUserId={organizerUserId}
        label="Задать вопрос"
        placeholder="Например: нужна ли своя экипировка?"
        submitLabel="Отправить вопрос"
        onSent={(info) => handleSent(info, 'question')}
      />
    );
  };

  return (
    <section aria-labelledby={headingId} className={cn('flex flex-col gap-4', className)}>
      <Heading id={headingId} className="text-subtitle font-semibold text-foreground">
        Обсуждение
        {pages && total > 0 && (
          <span className="ml-2 text-base font-normal text-zinc-600">
            {total} {pluralRu(total, MESSAGES_FORMS)}
          </span>
        )}
        {!pages && !query.isError && (
          <span role="status" aria-label="Считаем сообщения" className="ml-2 inline-flex w-24 align-middle">
            <Skeleton loading className="h-6 w-full rounded-lg" containerClassName="w-full" />
          </span>
        )}
      </Heading>
      {renderList()}
      {/* Сообщение о своём действии озвучивается скринридером; о том, что вопрос ушёл на другую страницу, видно всем */}
      <p role="status" className={notice?.isVisible ? 'text-base font-medium text-foreground' : 'sr-only'}>
        <span key={notice?.id}>{notice?.text}</span>
      </p>
      {renderComposer()}
    </section>
  );
};
