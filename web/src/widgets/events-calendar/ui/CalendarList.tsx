'use client';

import { SpecialGroupBadge } from '@/entities/event';
import { getEventSportName } from '@/entities/sport';

import { EVENT_FORMAT_LABELS, REGISTRATION_MODE_LABELS, type IEvent } from '@/entities/event';
import { cn } from '@/shared/lib/cn';
import { formatDistanceKm } from '@/shared/lib/geo';
import { CardFacts } from '@/shared/ui/CardFacts';
import { EventTime } from '@/shared/ui/EventTime';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { ArrowRight } from '@gravity-ui/icons';
import { Button } from '@heroui/react';

interface ICalendarListProps {
  events: IEvent[];
  selectedId?: number;
  onOpen: (event: IEvent) => void;
}

/** Рендерит мероприятия периода карточками для основного вида на узком экране. */
export const CalendarList = ({ events, selectedId, onOpen }: ICalendarListProps) => (
  <ul aria-label="Список мероприятий" className="grid gap-5 tablet-md:grid-cols-2 tablet-lg:grid-cols-3">
    {events.map((event) => (
      <li
        key={event.id}
        className={cn('sl-activity sl-event-card', event.id === selectedId && 'border-accent ring-1 ring-accent')}
      >
        <div className="sl-card__top">
          <p className="sl-activity__sport">{getEventSportName(event)}</p>
          <Button className={cn(primaryButtonClassName, 'sl-card__action')} onPress={() => onOpen(event)}>
            О встрече <ArrowRight width={18} height={18} className="shrink-0" aria-hidden="true" />
            <span className="sr-only">: {event.title}</span>
          </Button>
        </div>
        <h3>{event.title}</h3>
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
                  ? ['Онлайн', event.onlinePlatform].filter(Boolean).join(' · ')
                  : event.location,
            },
            ...(event.locationType !== 'online' && typeof event.distanceKm === 'number'
              ? [{ label: 'Расстояние', value: formatDistanceKm(event.distanceKm) }]
              : []),
            { label: 'Формат', value: EVENT_FORMAT_LABELS[event.format] },
            { label: 'Способ записи', value: REGISTRATION_MODE_LABELS[event.registrationMode] },
            {
              label: 'Участники',
              value: event.maxParticipants !== null ? `До ${event.maxParticipants}` : 'Без ограничения',
            },
          ]}
        />
        {event.description && (
          <p className="line-clamp-3 text-base whitespace-pre-wrap wrap-break-word text-muted">{event.description}</p>
        )}
      </li>
    ))}
  </ul>
);
