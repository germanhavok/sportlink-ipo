'use client';

import type { IEventDto } from '@/entities/event';
import { ApplicationsList, ParticipantsList } from '@/features/organizer-cabinet';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorMessage } from '@/shared/api/errors';
import { getEventParticipantsQueryOptions } from '@/shared/api/getPublicEvent';
import { cn } from '@/shared/lib/cn';
import { getPublicProfileRoute } from '@/shared/lib/constants/routesEnum';
import { pluralRu } from '@/shared/lib/plural';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import {
  focusRingClassName,
  ghostButtonClassName,
  secondaryButtonClassName,
} from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { formatParticipantsCount } from '../model/eventDetails';

export interface IEventParticipantsProps {
  event: IEventDto;
  /** Момент, относительно которого мероприятие считается прошедшим; пока не задан, число мест не показывается. */
  now?: Date;
  className?: string;
}

const COLLAPSED_COUNT = 12;

/** Число мест осмысленно, только пока на мероприятие можно записаться. */
const isRegistrationOpen = (event: IEventDto, now: Date): boolean =>
  event.status === 'published' &&
  event.joinState !== 'closed' &&
  new Date(event.endsAt ?? event.startsAt).getTime() > now.getTime();

const getSpotsText = (spotsLeft: number | null | undefined): string | null => {
  if (spotsLeft == null) return null;
  if (spotsLeft <= 0) return 'Свободных мест нет';
  return `Свободно ${spotsLeft} ${pluralRu(spotsLeft, ['место', 'места', 'мест'])}`;
};

/** Рендерит публичный состав со счётчиком из той же выдачи, а автору — заявки и состав с уровнями участников. */
export const EventParticipants = ({ event, now, className }: IEventParticipantsProps) => {
  const titleId = useId();
  const [expanded, setExpanded] = useState(false);
  const me = useQuery(getMeQueryOptions());
  const participants = useQuery(getEventParticipantsQueryOptions(event.id));

  if (me.data?.id === event.organizer.id) {
    return (
      <div className={cn('flex flex-col gap-6', className)}>
        {event.status === 'published' && event.registrationMode === 'application' && (
          <ApplicationsList eventId={event.id} event={event} />
        )}
        <ParticipantsList eventId={event.id} event={event} />
      </div>
    );
  }

  const count = participants.data?.length ?? event.participantsCount;
  const capacity =
    event.maxParticipants ??
    (event.teamCount != null && event.teamSize != null ? event.teamCount * event.teamSize : null);
  const spotsText =
    now && isRegistrationOpen(event, now)
      ? getSpotsText(capacity === null ? null : Math.max(0, capacity - count))
      : null;
  const visible = expanded ? participants.data : participants.data?.slice(0, COLLAPSED_COUNT);
  const hiddenCount = (participants.data?.length ?? 0) - COLLAPSED_COUNT;

  const renderNames = () => {
    if (participants.isPending) {
      return (
        <div role="status" aria-busy="true" aria-label="Загружаем список участников">
          <span className="sr-only">Загружаем список участников…</span>
          <Skeleton
            loading
            inline
            count={4}
            containerClassName="flex-wrap gap-2"
            className="h-11 w-28 flex-none rounded-full tablet-sm:w-32"
          />
        </div>
      );
    }
    if (participants.isError) {
      return (
        <div className="flex flex-col items-start gap-3">
          <ErrorAlert title="Не получилось загрузить участников" message={getApiErrorMessage(participants.error)} />
          <Button type="button" className={secondaryButtonClassName} onPress={() => void participants.refetch()}>
            Попробовать ещё раз
          </Button>
        </div>
      );
    }
    if (!visible?.length) return <p className="text-base text-muted">Пока никто не записался</p>;

    return (
      <>
        <ul className="flex flex-wrap gap-2" aria-label="Подтверждённые участники">
          {visible.map((participant) => (
            <li key={participant.id} className="max-w-full">
              <TransitionLink
                href={getPublicProfileRoute(participant.id)}
                prefetch={false}
                aria-label={`Профиль участника ${participant.name}`}
                className={cn(
                  'block min-h-11 max-w-full rounded-full border border-border bg-surface-secondary px-4 py-2 text-base leading-7 wrap-break-word text-foreground underline underline-offset-4 hover:border-accent hover:text-accent',
                  focusRingClassName,
                )}
              >
                {participant.name}
              </TransitionLink>
            </li>
          ))}
        </ul>
        {hiddenCount > 0 && (
          <Button
            type="button"
            className={cn(ghostButtonClassName, 'mt-2 min-h-12')}
            aria-expanded={expanded}
            onPress={() => setExpanded((value) => !value)}
          >
            {expanded ? 'Свернуть список' : `Показать всех (ещё ${hiddenCount})`}
          </Button>
        )}
      </>
    );
  };

  return (
    <section className={cn('flex flex-col gap-3', className)} aria-labelledby={titleId}>
      <div>
        <h3 id={titleId} className="text-lg font-semibold text-foreground">
          Участники
        </h3>
        {/* div, а не p: внутри скелетон тоже блок */}
        <div className="mt-1 flex flex-wrap items-center gap-x-1 text-body-large text-foreground">
          <span className="font-semibold">{formatParticipantsCount(count, event.maxParticipants)}</span>
          {spotsText && <span className="text-muted"> · {spotsText}</span>}
          {/* Число мест зависит от момента времени: до монтирования держим для него место */}
          {!spotsText && !now && capacity !== null && event.status === 'published' && (
            <span role="status" aria-label="Считаем свободные места" className="flex items-center gap-1 text-muted">
              ·
              <Skeleton loading className="h-6 w-28 rounded-lg" containerClassName="w-28" />
            </span>
          )}
        </div>
      </div>
      {renderNames()}
    </section>
  );
};
