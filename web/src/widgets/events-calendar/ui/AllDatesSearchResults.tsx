'use client';

import type { IEvent } from '@/entities/event';
import { getApiErrorMessage } from '@/shared/api/errors';
import { getEventsQueryOptions } from '@/shared/api/events/api/getEvents';
import { getSportsQueryOptions } from '@/shared/api/sports/api/getSports';
import { cn } from '@/shared/lib/cn';
import { ERoutesEnum, getEventRoute } from '@/shared/lib/constants/routesEnum';
import { useTransitionRouter } from '@/shared/ui/TransitionLink/lib/useTransitionRouter';
import { Button, Pagination } from '@heroui/react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import {
  EMPTY_CALENDAR_FILTERS,
  parseCalendarSearchParams,
  serializeCalendarSearchParams,
  type ICalendarFilters,
  type ICalendarUrlState,
} from '../model/filters';
import { EVENTS_PAGE_SIZE, getPageTokens } from '../model/pagination';
import { CalendarFilters } from './CalendarFilters';
import { CalendarList } from './CalendarList';
import {
  CalendarSegment,
  paginationCompactItemClassName,
  paginationContentClassName,
  paginationControlClassName,
  paginationPageItemClassName,
  segmentGroupClassName,
} from './CalendarSegment';
import { CalendarContentSkeleton, CalendarCountSkeleton } from './CalendarSkeleton';

/** Показывает все совпавшие мероприятия без границ месяца; страницы загружает с сервера. */
export const AllDatesSearchResults = () => {
  const searchParams = useSearchParams();
  const router = useTransitionRouter();
  const urlState = parseCalendarSearchParams(searchParams);
  const { filters, scope } = urlState;
  const search = filters.search.trim().slice(0, 200);
  const rawPage = Number(searchParams.get('page') ?? '1');
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const filtersKey = JSON.stringify(filters);
  const [draft, setDraft] = useState({ key: filtersKey, filters });
  if (draft.key !== filtersKey) setDraft({ key: filtersKey, filters });
  const draftFilters = draft.key === filtersKey ? draft.filters : filters;

  const sports = useQuery(getSportsQueryOptions());
  const events = useQuery({
    ...getEventsQueryOptions({
      search,
      page,
      limit: EVENTS_PAGE_SIZE,
      sort: 'startsAt',
      scope: scope === 'archive' ? 'past' : 'upcoming',
      sportId: filters.sportId ? Number(filters.sportId) : undefined,
      specialGroupId: filters.specialGroupId ? Number(filters.specialGroupId) : undefined,
      format: filters.format || undefined,
      registrationMode: filters.registrationMode || undefined,
      locationType: filters.locationType || undefined,
      beginnerFriendly: filters.beginnerFriendly === 'true' ? true : undefined,
    }),
    placeholderData: keepPreviousData,
  });
  // Ключ последних загруженных фильтров: скелетон нужен при смене фильтров, а при смене страницы остаётся прежний список.
  const dataKey = `${scope}|${filtersKey}`;
  const [settledKey, setSettledKey] = useState(dataKey);
  if (!events.isPending && !events.isPlaceholderData && settledKey !== dataKey) setSettledKey(dataKey);
  const isLoadingResults = events.isPending || (events.isPlaceholderData && settledKey !== dataKey);
  const pageCount = Math.max(1, Math.ceil((events.data?.total ?? 0) / EVENTS_PAGE_SIZE));

  const updateUrl = (
    patch: Partial<ICalendarUrlState>,
    options?: { exit?: boolean; page?: number; replace?: boolean },
  ) => {
    const current = parseCalendarSearchParams(new URLSearchParams(window.location.search));
    const next = { ...current, ...patch };
    const params = serializeCalendarSearchParams(next, window.location.search);
    if (options?.exit) params.delete('range');
    else params.set('range', 'all');
    if (!options?.exit) params.delete('sort');
    if (options?.page && options.page > 1) params.set('page', String(options.page));
    else params.delete('page');
    const href = `${window.location.pathname}?${params}${window.location.hash}`;
    if (options?.replace) window.history.replaceState(null, '', href);
    else window.history.pushState(null, '', href);
  };

  const changeFilters = (patch: Partial<ICalendarFilters>) => {
    setDraft({ key: filtersKey, filters: { ...draftFilters, ...patch } });
  };
  const openEvent = (event: IEvent) => {
    const returnTo = `${ERoutesEnum.Events}?${searchParams}`;
    router.push(`${getEventRoute(event.id)}?from=${encodeURIComponent(returnTo)}`);
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-5 rounded-3xl bg-accent/10 p-5 tablet-md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-subtitle font-semibold wrap-break-word tablet-md:text-heading">
              Результаты поиска за всё время
            </h2>
            <p className="mt-1 text-base text-muted">
              {scope === 'archive' ? 'Прошедшие мероприятия' : 'Предстоящие мероприятия'} без ограничения месяца
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              className="min-h-12 text-base"
              onPress={() => updateUrl({ mode: 'calendar', view: 'month' }, { exit: true })}
            >
              К календарю
            </Button>
            <Button
              variant="secondary"
              className="min-h-12 text-base"
              onPress={() => updateUrl({ mode: 'map' }, { exit: true })}
            >
              На карту
            </Button>
          </div>
        </div>
        <div role="group" aria-label="Период результатов поиска" className={cn(segmentGroupClassName, 'self-start')}>
          <CalendarSegment isSelected={scope === 'announce'} onPress={() => updateUrl({ scope: 'announce' })}>
            Анонс
          </CalendarSegment>
          <CalendarSegment isSelected={scope === 'archive'} onPress={() => updateUrl({ scope: 'archive' })}>
            Архив
          </CalendarSegment>
        </div>
        <CalendarFilters
          filters={draftFilters}
          sports={sports.data ?? []}
          isSportsUnavailable={sports.isError}
          isSportsLoading={sports.isPending}
          isSearching={events.isFetching}
          onSubmit={() => {
            if (JSON.stringify(draftFilters) === filtersKey) void events.refetch();
            else updateUrl({ filters: draftFilters });
          }}
          isNearMe={false}
          locationStatus="idle"
          onChange={changeFilters}
          onNearMeChange={() => updateUrl({ mode: 'list', sort: 'distance' }, { exit: true })}
          onReset={() => {
            setDraft({ key: filtersKey, filters: EMPTY_CALENDAR_FILTERS });
            updateUrl({ filters: EMPTY_CALENDAR_FILTERS });
          }}
        />
      </section>
      <div className="min-h-6 text-base text-muted" role="status" aria-live="polite">
        {isLoadingResults && !events.isError ? (
          <CalendarCountSkeleton />
        ) : events.isFetching ? (
          'Обновляем результаты…'
        ) : events.data ? (
          `Найдено мероприятий: ${events.data.total}`
        ) : (
          ''
        )}
      </div>
      {events.isError ? (
        <div role="alert" className="rounded-2xl border border-border bg-surface p-6">
          <h3 className="text-lg font-semibold">Не удалось загрузить мероприятия</h3>
          <p className="my-3 text-base text-muted">{getApiErrorMessage(events.error)}</p>
          <Button variant="secondary" className="min-h-12 text-base" onPress={() => void events.refetch()}>
            Повторить
          </Button>
        </div>
      ) : isLoadingResults || !events.data ? (
        <CalendarContentSkeleton />
      ) : events.data.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface px-5 py-10 text-center tablet-md:p-10">
          <h3 className="text-subtitle font-semibold">Ничего не найдено</h3>
          <p className="mt-2 text-base text-muted">Попробуйте другое название или измените фильтры.</p>
          {page > 1 && (
            <Button className="mt-4 min-h-12 text-base" variant="secondary" onPress={() => updateUrl({}, { page: 1 })}>
              На первую страницу
            </Button>
          )}
        </div>
      ) : (
        <div aria-busy={events.isFetching} className="flex flex-col gap-6">
          <CalendarList events={events.data.items} onOpen={openEvent} />
          {pageCount > 1 && (
            <Pagination
              aria-label="Страницы результатов поиска"
              className="w-full flex-col justify-between gap-3 text-base tablet-md:flex-row"
            >
              <Pagination.Summary>
                {(page - 1) * EVENTS_PAGE_SIZE + 1}–{Math.min(page * EVENTS_PAGE_SIZE, events.data.total)} из{' '}
                {events.data.total}
              </Pagination.Summary>
              <Pagination.Content className={paginationContentClassName}>
                <Pagination.Item>
                  <Pagination.Previous
                    className={paginationControlClassName}
                    isDisabled={page <= 1 || events.isPlaceholderData}
                    onPress={() => updateUrl({}, { page: page - 1 })}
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
                        isDisabled={events.isPlaceholderData}
                        onPress={() => updateUrl({}, { page: token })}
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
                    isDisabled={page >= pageCount || events.isPlaceholderData}
                    onPress={() => updateUrl({}, { page: page + 1 })}
                  >
                    <span>Вперёд</span>
                    <Pagination.NextIcon />
                  </Pagination.Next>
                </Pagination.Item>
              </Pagination.Content>
            </Pagination>
          )}
        </div>
      )}
    </div>
  );
};
