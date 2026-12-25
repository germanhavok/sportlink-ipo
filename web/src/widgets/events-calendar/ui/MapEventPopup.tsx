'use client';

import { EventTime } from '@/shared/ui/EventTime';

import { SpecialGroupBadge } from '@/entities/event';
import { getEventSportName } from '@/entities/sport';

import { EVENT_FORMAT_LABELS, type IEvent } from '@/entities/event';
import { cn } from '@/shared/lib/cn';
import { focusRingClassName } from './CalendarSegment';

interface IMapEventPopupProps {
  /** Место и мероприятия этой точки. */
  location: string;
  events: IEvent[];
  onOpen: (event: IEvent) => void;
}

/**
 * Краткая карточка над меткой: место и мероприятия точки с датой, видом спорта и переходом на страницу мероприятия.
 * Карточка живёт внутри DOM карты, которая сама обрабатывает указатель, поэтому здесь обычная кнопка с `onClick`:
 * обработка нажатия React Aria опирается на pointerdown и при перехвате событий картой могла бы не сработать.
 */
export const MapEventPopup = ({ location, events, onOpen }: IMapEventPopupProps) => (
  <div className="flex flex-col gap-3 text-foreground">
    <div className="pr-8">
      <p className="text-base font-semibold wrap-break-word">{location}</p>
      {events.length > 1 && <p className="text-sm text-muted">Мероприятий: {events.length}</p>}
    </div>
    <ul className="-m-1 flex max-h-64 flex-col gap-2 overflow-y-auto p-1">
      {events.map((event) => (
        <li key={event.id}>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => onOpen(event)}
            className={cn(
              'flex min-h-12 w-full cursor-pointer min-w-0 flex-col items-start justify-start gap-0.5 rounded-xl border border-border bg-surface px-3 py-2',
              'text-left text-base font-normal text-foreground hover:border-accent hover:bg-accent/10',
              'motion-safe:transition-colors motion-safe:duration-200',
              focusRingClassName,
            )}
          >
            <span className="max-w-full text-sm wrap-break-word text-muted">
              {getEventSportName(event)} · {EVENT_FORMAT_LABELS[event.format]}
            </span>
            <span className="max-w-full font-semibold wrap-break-word">{event.title}</span>
            <SpecialGroupBadge event={event} />
            <EventTime startsAt={event.startsAt} locationType={event.locationType} className="text-sm text-muted" />
          </button>
        </li>
      ))}
    </ul>
  </div>
);
