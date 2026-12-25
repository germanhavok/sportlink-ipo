'use client';

import { getApiErrorMessage } from '@/shared/api/errors';
import { getOrganizationEventsQueryOptions } from '@/shared/api/events/api/getOrganizationEvents';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import {
  getShownCountLabel,
  mergeEventPages,
  ORGANIZATION_EVENTS_TITLE,
  PAST_EMPTY_TEXT,
  PAST_TITLE,
  UPCOMING_EMPTY_TEXT,
} from '../model/events';
import { OrganizationEventCard } from './OrganizationEventCard';

export interface IOrganizationEventsSectionProps {
  organizationId: number;
  /** Публичная страница есть только у одобренной организации — по умолчанию её мероприятия «проверенные». */
  organizationApproved: boolean;
}

interface IEventsListProps {
  organizationId: number;
  scope: 'upcoming' | 'past';
  organizationApproved: boolean;
  /** Подпись списка для скринридера и уровень заголовков карточек. */
  listLabel: string;
  headingLevel?: 'h3' | 'h4';
  emptyText: string;
}

const EventsList = ({
  organizationId,
  scope,
  organizationApproved,
  listLabel,
  headingLevel,
  emptyText,
}: IEventsListProps) => {
  const query = useInfiniteQuery(getOrganizationEventsQueryOptions(organizationId, scope));

  if (query.data === undefined && !query.isError) {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Загружаем мероприятия организации"
        className="grid gap-5 tablet-md:grid-cols-2"
      >
        <span className="sr-only">Загрузка мероприятий организации</span>
        <Skeleton loading className="h-64 w-full rounded-(--sl-radius-card)" />
        <Skeleton loading className="h-64 w-full rounded-(--sl-radius-card)" />
      </div>
    );
  }

  if (query.data === undefined) {
    return (
      <div className="flex flex-col items-start gap-3">
        <ErrorAlert title="Не удалось загрузить мероприятия" message={getApiErrorMessage(query.error)} />
        <Button type="button" className={secondaryButtonClassName} onPress={() => void query.refetch()}>
          Попробовать ещё раз
        </Button>
      </div>
    );
  }

  // Состав «предстоящих» и «прошедших» определяет сервер: идущее мероприятие с открытой записью остаётся в предстоящих
  const events = mergeEventPages(query.data.pages);
  const total = query.data.pages[0]?.total ?? events.length;

  return (
    <div className="flex flex-col gap-4">
      {events.length === 0 && !query.hasNextPage ? (
        <p className="rounded-2xl border border-dashed border-zinc-300 p-5 text-body-large text-zinc-600">
          {emptyText}
        </p>
      ) : (
        <>
          <ul className="grid gap-5 tablet-md:grid-cols-2" aria-label={listLabel}>
            {events.map((event) => (
              <OrganizationEventCard
                key={event.id}
                event={event}
                organizationApproved={organizationApproved}
                headingLevel={headingLevel}
              />
            ))}
          </ul>
          {(query.hasNextPage || query.isFetchNextPageError) && (
            <div className="flex flex-col items-start gap-3">
              {query.isFetchNextPageError && (
                <ErrorAlert title="Не удалось загрузить ещё" message={getApiErrorMessage(query.error)} />
              )}
              <p className="text-base text-zinc-600" aria-live="polite">
                {getShownCountLabel(events.length, total)}
              </p>
              {query.isFetchingNextPage && (
                <div
                  role="status"
                  aria-busy="true"
                  aria-label="Загружаем ещё мероприятия"
                  className="grid w-full gap-5 tablet-md:grid-cols-2"
                >
                  <Skeleton loading className="h-64 w-full rounded-(--sl-radius-card)" />
                  <Skeleton
                    loading
                    className="h-64 w-full rounded-(--sl-radius-card)"
                    containerClassName="hidden tablet-md:flex"
                  />
                </div>
              )}
              <Button
                type="button"
                className={secondaryButtonClassName}
                isPending={query.isFetchingNextPage}
                onPress={() => void query.fetchNextPage()}
              >
                Показать ещё
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

/** Блок «Мероприятия организации»: предстоящие сразу, архив — по кнопке. */
export const OrganizationEventsSection = ({
  organizationId,
  organizationApproved,
}: IOrganizationEventsSectionProps) => {
  const [showPast, setShowPast] = useState(false);
  const pastHeadingRef = useRef<HTMLHeadingElement>(null);

  // Кнопка «Показать прошедшие» пропадает — фокус переносится на заголовок архива, чтобы он не потерялся
  useEffect(() => {
    if (showPast) pastHeadingRef.current?.focus();
  }, [showPast]);

  return (
    <section aria-labelledby="organization-events-title" className="flex flex-col gap-6">
      <h2 id="organization-events-title" className="text-title font-semibold text-foreground">
        {ORGANIZATION_EVENTS_TITLE}
      </h2>
      <EventsList
        organizationId={organizationId}
        scope="upcoming"
        organizationApproved={organizationApproved}
        listLabel={ORGANIZATION_EVENTS_TITLE}
        emptyText={UPCOMING_EMPTY_TEXT}
      />
      {showPast ? (
        <div className="flex flex-col gap-4">
          <h3 ref={pastHeadingRef} tabIndex={-1} className="text-subtitle font-semibold text-foreground">
            {PAST_TITLE}
          </h3>
          <EventsList
            organizationId={organizationId}
            scope="past"
            organizationApproved={organizationApproved}
            listLabel={PAST_TITLE}
            headingLevel="h4"
            emptyText={PAST_EMPTY_TEXT}
          />
        </div>
      ) : (
        <Button type="button" className={`${secondaryButtonClassName} w-fit`} onPress={() => setShowPast(true)}>
          Показать прошедшие
        </Button>
      )}
    </section>
  );
};
