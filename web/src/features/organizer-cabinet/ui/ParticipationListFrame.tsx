'use client';

import { getOrganizerErrorMessage } from '@/shared/api/events/model/organizerErrors';
import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';
import type { ReactNode, Ref } from 'react';
import type { useParticipationPages } from '../model/useParticipationPages';

export interface IParticipationListFrameProps {
  /** Уникальный в пределах страницы префикс для связи заголовка и блока. */
  id: string;
  title: string;
  pages: ReturnType<typeof useParticipationPages>;
  loadingLabel: string;
  errorTitle: string;
  emptyText: ReactNode;
  /** Поясняющий текст под заголовком, например почему кнопки решений скрыты. */
  note?: ReactNode;
  headingRef?: Ref<HTMLHeadingElement>;
  className?: string;
  /** Высота и радиус карточки-заглушки; по умолчанию как у карточки заявки. */
  skeletonClassName?: string;
  /** Раскладка заглушек, если список не колонкой (например, сетка в два столбца). */
  skeletonContainerClassName?: string;
  children: ReactNode;
}

/** Общая рамка списка записей: заголовок со счётчиком, загрузка, ошибка, пустое состояние и «Показать ещё». */
export const ParticipationListFrame = ({
  id,
  title,
  pages,
  loadingLabel,
  errorTitle,
  emptyText,
  note,
  headingRef,
  className,
  skeletonClassName = 'h-24 w-full rounded-xl',
  skeletonContainerClassName,
  children,
}: IParticipationListFrameProps) => {
  const { query, items, total } = pages;
  const headingId = `${id}-heading`;
  const hasData = query.data !== undefined;
  const remaining = Math.max(total - items.length, 0);

  return (
    <section aria-labelledby={headingId} className={cn('flex flex-col gap-4', className)}>
      <h2
        id={headingId}
        ref={headingRef}
        tabIndex={-1}
        className="flex items-center text-subtitle font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-foreground"
      >
        {title}
        {pages.isLoading ? (
          <Skeleton className="h-6 w-8 rounded-md" containerClassName="ml-2 w-8" />
        ) : (
          hasData && <span className="ml-2 font-normal text-zinc-600">{total}</span>
        )}
      </h2>
      {note && <div className="text-base text-zinc-700">{note}</div>}

      {pages.isLoading ? (
        <div role="status" aria-busy="true" aria-label={loadingLabel}>
          <Skeleton
            loading
            count={2}
            className={skeletonClassName}
            containerClassName={cn('gap-3', skeletonContainerClassName)}
          />
          <span className="sr-only">{loadingLabel}…</span>
        </div>
      ) : !hasData ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorAlert title={errorTitle} message={getOrganizerErrorMessage(query.error, 'load')} />
          <Button type="button" className={secondaryButtonClassName} onPress={() => void query.refetch()}>
            Повторить
          </Button>
        </div>
      ) : (
        <>
          {query.isError && (
            <div className="flex flex-col items-start gap-3">
              <ErrorAlert title={errorTitle} message={getOrganizerErrorMessage(query.error, 'load')} />
              <Button
                type="button"
                className={secondaryButtonClassName}
                onPress={() => void (query.hasNextPage ? query.fetchNextPage() : query.refetch())}
              >
                Повторить
              </Button>
            </div>
          )}
          {items.length === 0 ? <p className="text-body-large text-zinc-700">{emptyText}</p> : children}
          {query.isFetchingNextPage && (
            <div role="status" aria-busy="true" aria-label="Загружаем ещё">
              <Skeleton
                loading
                count={2}
                className={skeletonClassName}
                containerClassName={cn('gap-3', skeletonContainerClassName)}
              />
            </div>
          )}
          {query.hasNextPage && (
            <Button
              type="button"
              className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto tablet-sm:self-start')}
              isPending={query.isFetchingNextPage}
              onPress={() => void query.fetchNextPage()}
            >
              {query.isFetchingNextPage ? 'Загружаем…' : `Показать ещё${remaining > 0 ? ` (${remaining})` : ''}`}
            </Button>
          )}
        </>
      )}
    </section>
  );
};
