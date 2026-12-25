import type { IEventDto } from '@/entities/event';
import { EventTime } from '@/shared/ui/EventTime';
import { useId } from 'react';
import { formatEventDuration } from '../model/eventDetails';

export interface IEventWhenProps {
  event: IEventDto;
  className?: string;
}

/** Показывает начало мероприятия с часовым поясом и длительность, если известен конец. */
export const EventWhen = ({ event, className }: IEventWhenProps) => {
  const titleId = useId();
  const duration = event.endsAt ? formatEventDuration(event.startsAt, event.endsAt) : null;

  return (
    <section className={className} aria-labelledby={titleId}>
      <h2 id={titleId} className="text-lg font-semibold text-foreground">
        Когда
      </h2>
      <p className="mt-1 text-body-large wrap-break-word text-foreground">
        <EventTime startsAt={event.startsAt} locationType={event.locationType} />
      </p>
      {duration && <p className="text-base text-muted">Длительность: {duration}</p>}
    </section>
  );
};
