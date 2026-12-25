'use client';

import type { IEvent } from '@/entities/event';
import { useUserLocation } from '@/features/user-location';
import { getApiErrorMessage, shouldRetryRequest } from '@/shared/api/errors';
import { getEventsForPeriodQueryOptions } from '@/shared/api/events/api/getEvents';
import { getSportsQueryOptions } from '@/shared/api/sports/api/getSports';
import { cn } from '@/shared/lib/cn';
import { ERoutesEnum, getEventRoute } from '@/shared/lib/constants/routesEnum';
import { toNearParam } from '@/shared/lib/geo';
import { useBrowserTimeZone } from '@/shared/ui/EventTime';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { useTransitionRouter } from '@/shared/ui/TransitionLink/lib/useTransitionRouter';
import { Calendar, ChevronLeft, ChevronRight, ListUl, MapPin } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  buildPeriodQuery,
  EMPTY_CALENDAR_FILTERS,
  hasActiveFilters,
  parseCalendarSearchParams,
  serializeCalendarSearchParams,
  type ICalendarFilters,
  type ICalendarScope,
  type ICalendarUrlState,
  type ICalendarView,
  type IEventsMode,
} from '../model/filters';
import {
  addDays,
  addMonths,
  formatDayLabel,
  formatMonthLabel,
  getShortPeriodRange,
  isEventInPeriod,
  isSameMonth,
  startOfMonth,
  toDayKey,
} from '../model/month';
import { AllDatesSearchResults } from './AllDatesSearchResults';
import { CalendarFilters } from './CalendarFilters';
import { CalendarSegment, segmentGroupClassName } from './CalendarSegment';
import { CalendarContentSkeleton, CalendarCountSkeleton, CalendarScreenSkeleton } from './CalendarSkeleton';
import { EventsMap } from './EventsMap';
import { MonthGrid } from './MonthGrid';
import { PaginatedCalendarList } from './PaginatedCalendarList';
import { PeriodAgenda } from './PeriodAgenda';

const NARROW_QUERY = '(max-width: 63.99rem)';

const SCOPES: { value: ICalendarScope; label: string }[] = [
  { value: 'announce', label: 'Анонс' },
  { value: 'archive', label: 'Архив' },
];
const VIEWS: { value: ICalendarView; label: string }[] = [
  { value: 'day', label: 'День' },
  { value: 'week', label: 'Неделя' },
  { value: 'month', label: 'Месяц' },
  { value: 'list', label: 'Список' },
];
const MODES: { value: IEventsMode; label: string; Icon: typeof Calendar }[] = [
  { value: 'list', label: 'Список', Icon: ListUl },
  { value: 'calendar', label: 'Календарь', Icon: Calendar },
  { value: 'map', label: 'Карта', Icon: MapPin },
];

const periodButtonClassName = cn(primaryButtonClassName, 'size-12 min-h-12 min-w-12 shrink-0 rounded-xl px-0');

const subscribeNothing = () => () => {};
const subscribeNarrow = (onChange: () => void) => {
  const query = window.matchMedia(NARROW_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

/** Рендерит публичную выдачу списком по умолчанию, календарём или картой; открывает встречу на своей странице. */
export const EventsCalendar = () => {
  const isClient = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );

  if (!isClient) {
    return <CalendarScreenSkeleton />;
  }

  return <CalendarRouteScreen />;
};

const CalendarRouteScreen = () => {
  const searchParams = useSearchParams();
  const isAllDatesSearch = searchParams.get('range') === 'all';
  return isAllDatesSearch ? <AllDatesSearchResults /> : <CalendarScreen />;
};

const CalendarScreen = () => {
  const timeZone = useBrowserTimeZone();
  const [now] = useState(() => new Date());
  const router = useTransitionRouter();
  const searchParams = useSearchParams();
  const defaultScope = 'announce';
  const urlState = parseCalendarSearchParams(searchParams, defaultScope);
  const { filters, scope, mode, view: chosenView } = urlState;
  const search = filters.search;
  const filtersKey = JSON.stringify(filters);
  const [draft, setDraft] = useState({ key: filtersKey, filters });
  if (draft.key !== filtersKey) {
    setDraft({ key: filtersKey, filters });
  }
  const draftFilters = draft.key === filtersKey ? draft.filters : filters;
  const month = urlState.month
    ? new Date(`${urlState.month}-01T00:00:00`)
    : startOfMonth(urlState.date ? new Date(`${urlState.date}T00:00:00`) : now);
  const openEvent = (event: IEvent) => {
    const query = searchParams.toString();
    const returnTo = `${ERoutesEnum.Events}${query ? `?${query}` : ''}`;
    router.push(`${getEventRoute(event.id)}?from=${encodeURIComponent(returnTo)}`);
  };
  const isNarrow = useSyncExternalStore(
    subscribeNarrow,
    () => window.matchMedia(NARROW_QUERY).matches,
    () => false,
  );
  const view = mode === 'list' ? 'list' : (chosenView ?? (isNarrow ? 'list' : 'month'));

  const isShortPeriod = mode === 'calendar' && (view === 'day' || view === 'week');
  const date = urlState.date ? new Date(`${urlState.date}T00:00:00`) : isSameMonth(month, now) ? now : month;
  const periodDate = isShortPeriod ? date : month;
  const range = isShortPeriod ? getShortPeriodRange(date, view as 'day' | 'week') : null;
  const periodLabel =
    view === 'day' && isShortPeriod
      ? formatDayLabel(date)
      : range
        ? `${formatDayLabel(range.from)} — ${formatDayLabel(addDays(range.to, -1))}`
        : formatMonthLabel(month);
  const isCurrentPeriod = range ? now >= range.from && now < range.to : isSameMonth(month, now);

  const location = useUserLocation();
  const isNearMe = urlState.sort === 'distance';
  const near = isNearMe && location.point ? toNearParam(location.point) : undefined;
  const { status: locationStatus, locate } = location;
  useEffect(() => {
    if (isNearMe && locationStatus === 'idle') locate();
  }, [isNearMe, locationStatus, locate]);
  const periodQuery = buildPeriodQuery(periodDate, scope, filters, now, near, isShortPeriod ? view : 'month');
  const sports = useQuery(getSportsQueryOptions());
  const events = useQuery({
    ...getEventsForPeriodQueryOptions(periodQuery),
    enabled: periodQuery !== null,
    placeholderData: keepPreviousData,
    retry: shouldRetryRequest,
  });

  const items =
    periodQuery === null
      ? []
      : (events.data?.items ?? []).filter((event) =>
          isEventInPeriod(event, periodDate, isShortPeriod ? view : 'month', timeZone),
        );
  const listItems = scope === 'archive' && !near ? [...items].reverse() : items;
  const isFiltered = hasActiveFilters({ ...filters, search });

  const updateUrl = (patch: Partial<ICalendarUrlState>, replace = false) => {
    const current = parseCalendarSearchParams(new URLSearchParams(window.location.search), defaultScope);
    const params = serializeCalendarSearchParams({ ...current, ...patch }, window.location.search);
    params.delete('range');
    const href = `${window.location.pathname}?${params}${window.location.hash}`;
    if (replace) window.history.replaceState(null, '', href);
    else window.history.pushState(null, '', href);
  };

  const setMonth = (next: Date) => {
    updateUrl({ month: `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`, date: toDayKey(next) });
  };

  const changeFilters = (patch: Partial<ICalendarFilters>) => {
    setDraft({ key: filtersKey, filters: { ...draftFilters, ...patch } });
  };

  const changeNearMe = (isOn: boolean) => {
    if (isOn && location.status !== 'ready') {
      location.locate();
    }
    updateUrl({ sort: isOn ? 'distance' : undefined, ...(isOn && mode === 'calendar' ? { mode: 'list' } : {}) });
  };

  const resetFilters = () => {
    setDraft({ key: filtersKey, filters: EMPTY_CALENDAR_FILTERS });
    updateUrl({ filters: EMPTY_CALENDAR_FILTERS });
  };

  return (
    <div className="flex flex-col gap-6">
      {/* На телефоне — три равные колонки с иконкой над подписью, чтобы «Карта» не переносилась на вторую строку */}
      <div
        role="group"
        aria-label="Способ просмотра"
        className={cn(segmentGroupClassName, 'grid grid-cols-3 tablet-sm:flex tablet-sm:self-start')}
      >
        {MODES.map(({ value, label, Icon }) => (
          <CalendarSegment
            key={value}
            isSelected={mode === value}
            className="w-full flex-col gap-1 rounded-[1.25rem] px-2 py-1.5 text-sm tablet-sm:w-auto tablet-sm:flex-row tablet-sm:gap-2 tablet-sm:rounded-full tablet-sm:px-5 tablet-sm:py-0 tablet-sm:text-base"
            onPress={() => updateUrl({ mode: value })}
          >
            <Icon width={18} height={18} aria-hidden="true" />
            {label}
          </CalendarSegment>
        ))}
      </div>
      <section className="rounded-3xl bg-accent/10 p-4 tablet-md:p-6">
        <CalendarFilters
          filters={draftFilters}
          sports={sports.data ?? []}
          isSportsUnavailable={sports.isError}
          isSportsLoading={sports.isPending}
          isSearching={periodQuery !== null && events.isFetching}
          onSubmit={() => {
            if (JSON.stringify(draftFilters) === filtersKey) {
              if (periodQuery !== null) void events.refetch();
            } else updateUrl({ filters: draftFilters });
          }}
          isNearMe={isNearMe}
          locationStatus={location.status}
          onChange={changeFilters}
          onNearMeChange={changeNearMe}
          onReset={resetFilters}
        />
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-h-6 text-base text-muted" role="status">
          {periodQuery === null ? (
            scope === 'announce' ? (
              'Выбранный период уже прошёл — смотрите архив.'
            ) : (
              'Выбранный период ещё не наступил — смотрите анонс.'
            )
          ) : (events.isPending || events.isPlaceholderData) && !events.isError ? (
            <CalendarCountSkeleton />
          ) : events.isFetching ? (
            'Ищем мероприятия…'
          ) : events.data ? (
            `Мероприятий: ${events.data.total}`
          ) : (
            ''
          )}
        </div>
        {periodQuery !== null && !events.isPlaceholderData && events.data?.isTruncated && (
          <p className="text-sm text-muted">
            Показаны первые {events.data.items.length}. Уточните фильтры, чтобы увидеть остальные.
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1">
          <Button
            isIconOnly
            className={periodButtonClassName}
            aria-label={isShortPeriod ? (view === 'day' ? 'Предыдущий день' : 'Предыдущая неделя') : 'Предыдущий месяц'}
            onPress={() => setMonth(isShortPeriod ? addDays(date, view === 'day' ? -1 : -7) : addMonths(month, -1))}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <h2
            className={cn(
              'min-w-0 flex-1 px-2 text-center font-semibold wrap-break-word first-letter:uppercase tablet-md:w-72 tablet-md:flex-none',
              isShortPeriod && view === 'week' ? 'text-lg' : 'text-subtitle tablet-md:text-heading',
            )}
            aria-live="polite"
          >
            {periodLabel}
          </h2>
          <Button
            isIconOnly
            className={periodButtonClassName}
            aria-label={isShortPeriod ? (view === 'day' ? 'Следующий день' : 'Следующая неделя') : 'Следующий месяц'}
            onPress={() => setMonth(isShortPeriod ? addDays(date, view === 'day' ? 1 : 7) : addMonths(month, 1))}
          >
            <ChevronRight aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            className="h-auto min-h-12 basis-full justify-start px-2 text-base font-semibold text-accent underline-offset-4 hover:underline tablet-md:min-w-44 tablet-md:basis-auto tablet-md:justify-center tablet-md:px-4"
            isDisabled={isCurrentPeriod && scope === 'announce'}
            onPress={() => {
              updateUrl({
                month: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
                date: toDayKey(now),
                scope: 'announce',
              });
            }}
          >
            {isShortPeriod ? (view === 'day' ? 'Сегодня' : 'Текущая неделя') : 'Текущий месяц'}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Режим календаря" className={segmentGroupClassName}>
            {SCOPES.map((item) => (
              <CalendarSegment
                key={item.value}
                isSelected={scope === item.value}
                onPress={() => updateUrl({ scope: item.value })}
              >
                {item.label}
              </CalendarSegment>
            ))}
          </div>
          {mode === 'calendar' && (
            <div role="group" aria-label="Вид календаря" className={segmentGroupClassName}>
              {VIEWS.map((item) => (
                <CalendarSegment
                  key={item.value}
                  isSelected={view === item.value}
                  onPress={() => updateUrl({ view: item.value })}
                >
                  {item.label}
                </CalendarSegment>
              ))}
            </div>
          )}
        </div>
      </div>

      {periodQuery !== null && events.isError ? (
        <div role="alert" className="rounded-2xl border border-border bg-surface p-6">
          <h3 className="text-lg font-semibold">Не удалось загрузить календарь</h3>
          <p className="my-3 text-base text-muted">{getApiErrorMessage(events.error)}</p>
          <Button variant="secondary" className="min-h-12 text-base" onPress={() => void events.refetch()}>
            Повторить
          </Button>
        </div>
      ) : (events.isPending || events.isPlaceholderData) && periodQuery !== null ? (
        <CalendarContentSkeleton variant={mode === 'map' ? 'map' : view === 'list' ? 'cards' : 'grid'} />
      ) : mode === 'map' ? (
        <EventsMap events={items} onOpen={openEvent} />
      ) : view === 'day' || view === 'week' ? (
        <PeriodAgenda date={date} view={view} events={listItems} onOpen={openEvent} />
      ) : view === 'month' ? (
        <MonthGrid month={month} today={now} events={items} onOpen={openEvent} />
      ) : listItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface px-5 py-10 text-center tablet-md:p-10">
          <h3 className="text-subtitle font-semibold">
            {isFiltered ? 'Ничего не найдено' : 'В этом месяце мероприятий нет'}
          </h3>
          <p className="mt-2 text-base text-muted">
            {isFiltered ? 'Попробуйте изменить фильтры или сбросить их.' : 'Переключите месяц или режим календаря.'}
          </p>
          {isFiltered && (
            <Button className="mt-4 min-h-12 text-base" variant="secondary" onPress={resetFilters}>
              Сбросить фильтры
            </Button>
          )}
        </div>
      ) : (
        <PaginatedCalendarList key={JSON.stringify(periodQuery)} events={listItems} onOpen={openEvent} />
      )}
    </div>
  );
};
