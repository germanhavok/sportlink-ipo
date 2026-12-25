'use client';

import { EVENT_FORMAT_LABELS, REGISTRATION_MODE_LABELS, SpecialGroupBadge } from '@/entities/event';
import { getEventSportName } from '@/entities/sport';
import { getApiErrorMessage } from '@/shared/api/errors';
import { getEventsQueryOptions } from '@/shared/api/events/api/getEvents';
import { cn } from '@/shared/lib/cn';
import { getEventRoute } from '@/shared/lib/constants/routesEnum';
import { getPageTokens } from '@/shared/lib/pagination';
import { CardFacts } from '@/shared/ui/CardFacts';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { EventTime } from '@/shared/ui/EventTime';
import { Skeleton } from '@/shared/ui/Skeleton';
import {
  focusRingClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { ArrowRight } from '@gravity-ui/icons';
import { Button, Pagination } from '@heroui/react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useId, useRef } from 'react';
import { getSportEventsParams, parseSportEventsPage, SPORT_EVENTS_PAGE_SIZE } from './_params';

/** Подложка карточек мероприятий: повторяет сетку списка. */
const EventCardsSkeleton = () => (
  <div className="grid gap-5 tablet-md:grid-cols-2 tablet-lg:grid-cols-3">
    {Array.from({ length: 3 }, (_, index) => (
      <Skeleton key={index} loading className="h-80 w-full rounded-(--sl-radius-card)" />
    ))}
  </div>
);

const paginationControlClassName = cn('min-h-12 min-w-12 text-base', focusRingClassName);
// На телефоне номера страниц не помещаются в строку — остаются «Назад», «N из M» и «Вперёд»
const paginationContentClassName = 'w-full justify-between tablet-sm:w-auto';
const paginationPageItemClassName = 'hidden tablet-sm:inline-flex';
const paginationCompactItemClassName = 'px-2 whitespace-nowrap tabular-nums tablet-sm:hidden';

interface ISportEventsProps {
  sportId: number;
}

/** Рендерит предстоящие опубликованные мероприятия вида спорта с серверной пагинацией и номером страницы в `?page=`. */
export const SportEvents = ({ sportId }: ISportEventsProps) => {
  const headingId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const searchParams = useSearchParams();
  const page = parseSportEventsPage(searchParams.get('page'));
  const events = useQuery({
    ...getEventsQueryOptions(getSportEventsParams(sportId, page)),
    placeholderData: keepPreviousData,
  });
  const pageCount = Math.max(1, Math.ceil((events.data?.total ?? 0) / SPORT_EVENTS_PAGE_SIZE));

  const goToPage = (next: number) => {
    const params = new URLSearchParams(window.location.search);
    if (next > 1) params.set('page', String(next));
    else params.delete('page');
    const query = params.toString();
    window.history.pushState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
    sectionRef.current?.scrollIntoView({ block: 'start' });
  };

  const renderBody = () => {
    if (events.isPending) {
      return (
        <div role="status" aria-busy="true" aria-label="Загрузка мероприятий">
          <EventCardsSkeleton />
        </div>
      );
    }

    if (events.isError) {
      return (
        <div className="flex flex-col items-start gap-4">
          <ErrorAlert title="Не удалось загрузить мероприятия" message={getApiErrorMessage(events.error)} />
          <div className="flex flex-wrap gap-3">
            <Button type="button" className={secondaryButtonClassName} onPress={() => void events.refetch()}>
              Попробовать ещё раз
            </Button>
            {page > 1 && (
              <Button type="button" className={secondaryButtonClassName} onPress={() => goToPage(1)}>
                На первую страницу
              </Button>
            )}
          </div>
        </div>
      );
    }

    const { items, total } = events.data;

    if (items.length === 0) {
      return (
        <div className="flex flex-col items-start gap-4 rounded-xl bg-background p-5">
          <p className="text-body-large text-zinc-700">
            {page > 1 ? 'На этой странице мероприятий нет.' : 'Предстоящих мероприятий по этому виду спорта пока нет.'}
          </p>
          {page > 1 && (
            <Button type="button" className={secondaryButtonClassName} onPress={() => goToPage(1)}>
              На первую страницу
            </Button>
          )}
        </div>
      );
    }

    return (
      <div aria-busy={events.isFetching} className="flex flex-col gap-6">
        {events.isPlaceholderData ? (
          <div role="status" aria-busy="true" aria-label="Загрузка мероприятий">
            <EventCardsSkeleton />
          </div>
        ) : (
          <ul className="grid gap-5 tablet-md:grid-cols-2 tablet-lg:grid-cols-3">
            {items.map((event) => (
              <li key={event.id} className="sl-activity sl-event-card">
                <div className="sl-card__top">
                  <p className="sl-activity__sport">{getEventSportName(event)}</p>
                  <TransitionLink
                    href={getEventRoute(event.id)}
                    className={cn(primaryButtonClassName, 'sl-card__action')}
                  >
                    О встрече <ArrowRight width={18} height={18} className="shrink-0" aria-hidden="true" />
                    <span className="sr-only">: {event.title}</span>
                  </TransitionLink>
                </div>
                <h3 className="text-foreground">
                  <TransitionLink
                    href={getEventRoute(event.id)}
                    className="underline-offset-4 hover:underline focus-visible:underline"
                  >
                    {event.title}
                  </TransitionLink>
                </h3>
                <SpecialGroupBadge event={event} />
                <CardFacts
                  rows={[
                    {
                      label: 'Дата и время',
                      value: <EventTime startsAt={event.startsAt} locationType={event.locationType} />,
                    },
                    {
                      label: 'Место проведения',
                      value:
                        event.locationType === 'online'
                          ? ['Онлайн', event.onlinePlatform?.trim()].filter(Boolean).join(' · ')
                          : event.location || 'Не указано',
                    },
                    { label: 'Формат', value: EVENT_FORMAT_LABELS[event.format] },
                    { label: 'Способ записи', value: REGISTRATION_MODE_LABELS[event.registrationMode] },
                    {
                      label: 'Участники',
                      value:
                        event.maxParticipants === null
                          ? `${event.participantsCount} · без ограничения`
                          : `${event.participantsCount} из ${event.maxParticipants}`,
                    },
                  ]}
                />
              </li>
            ))}
          </ul>
        )}
        {pageCount > 1 && (
          <Pagination
            aria-label="Страницы списка мероприятий"
            className="w-full flex-col justify-between gap-3 text-base tablet-md:flex-row"
          >
            <Pagination.Summary>
              {(page - 1) * SPORT_EVENTS_PAGE_SIZE + 1}–{Math.min(page * SPORT_EVENTS_PAGE_SIZE, total)} из {total}
            </Pagination.Summary>
            <Pagination.Content className={paginationContentClassName}>
              <Pagination.Item>
                <Pagination.Previous
                  className={paginationControlClassName}
                  isDisabled={page <= 1 || events.isPlaceholderData}
                  onPress={() => goToPage(page - 1)}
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
                      onPress={() => goToPage(token)}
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
                  onPress={() => goToPage(page + 1)}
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

  return (
    <section ref={sectionRef} aria-labelledby={headingId} className="flex scroll-mt-6 flex-col gap-4">
      <h2 id={headingId} className="text-subtitle font-semibold text-foreground">
        Предстоящие мероприятия
      </h2>
      <p className="sr-only" role="status" aria-live="polite">
        {events.isFetching
          ? 'Обновляем список мероприятий…'
          : events.data
            ? `Найдено мероприятий: ${events.data.total}`
            : ''}
      </p>
      {renderBody()}
    </section>
  );
};
