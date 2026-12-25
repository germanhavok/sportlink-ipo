'use client';

import type { IEvent } from '@/entities/event';
import { Pagination } from '@heroui/react';
import { useRef, useState } from 'react';
import { EVENTS_PAGE_SIZE, getPageCount, getPageTokens, sliceAtPage } from '../model/pagination';
import { CalendarList } from './CalendarList';
import {
  paginationCompactItemClassName,
  paginationContentClassName,
  paginationControlClassName,
  paginationPageItemClassName,
} from './CalendarSegment';

interface IPaginatedCalendarListProps {
  events: IEvent[];
  selectedId?: number;
  onOpen: (event: IEvent) => void;
}

/** Список мероприятий периода по страницам. Чтобы вернуться на первую при новом наборе, родитель меняет `key`. */
export const PaginatedCalendarList = ({ events, selectedId, onOpen }: IPaginatedCalendarListProps) => {
  const [requestedPage, setRequestedPage] = useState(1);
  const listRef = useRef<HTMLDivElement>(null);
  const pageCount = getPageCount(events.length);
  // Набор может ужаться под тем же ключом (например, обновился кеш) — не остаёмся на несуществующей странице
  const page = Math.min(requestedPage, pageCount);

  const goTo = (next: number) => {
    setRequestedPage(next);
    listRef.current?.scrollIntoView({ block: 'start' });
  };

  const from = (page - 1) * EVENTS_PAGE_SIZE + 1;
  const to = Math.min(page * EVENTS_PAGE_SIZE, events.length);

  return (
    <div ref={listRef} className="flex scroll-mt-6 flex-col gap-6">
      <CalendarList events={sliceAtPage(events, page)} selectedId={selectedId} onOpen={onOpen} />
      {pageCount > 1 && (
        <Pagination
          aria-label="Страницы списка мероприятий"
          className="w-full flex-col justify-between gap-3 text-base tablet-md:flex-row"
        >
          <Pagination.Summary>
            {from}–{to} из {events.length}
          </Pagination.Summary>
          <Pagination.Content className={paginationContentClassName}>
            <Pagination.Item>
              <Pagination.Previous
                className={paginationControlClassName}
                isDisabled={page === 1}
                onPress={() => goTo(page - 1)}
              >
                <Pagination.PreviousIcon />
                <span>Назад</span>
              </Pagination.Previous>
            </Pagination.Item>
            {getPageTokens(page, pageCount).map((token) =>
              typeof token === 'number' ? (
                <Pagination.Item key={token} className={paginationPageItemClassName}>
                  <Pagination.Link
                    className={paginationControlClassName}
                    isActive={token === page}
                    aria-label={`Страница ${token}`}
                    aria-current={token === page ? 'page' : undefined}
                    onPress={() => goTo(token)}
                  >
                    {token}
                  </Pagination.Link>
                </Pagination.Item>
              ) : (
                <Pagination.Item key={token} className={paginationPageItemClassName}>
                  <Pagination.Ellipsis />
                </Pagination.Item>
              ),
            )}
            <Pagination.Item className={paginationCompactItemClassName}>
              <span className="sr-only">Страница </span>
              {page} из {pageCount}
            </Pagination.Item>
            <Pagination.Item>
              <Pagination.Next
                className={paginationControlClassName}
                isDisabled={page === pageCount}
                onPress={() => goTo(page + 1)}
              >
                <span>Вперёд</span>
                <Pagination.NextIcon />
              </Pagination.Next>
            </Pagination.Item>
          </Pagination.Content>
        </Pagination>
      )}
    </div>
  );
};
