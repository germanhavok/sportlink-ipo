import type { IEventDto } from '@/entities/event';
import { cn } from '@/shared/lib/cn';
import { EventTeams } from '@/widgets/event-teams';
import { useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { EventBanners } from './EventBanners';
import { EventFacts } from './EventFacts';
import { EventHeader } from './EventHeader';
import { EventParticipants } from './EventParticipants';
import { EventPrivateInfo } from './EventPrivateInfo';
import { EventWhere } from './EventWhere';

export interface IEventDetailsProps {
  event: IEventDto;
  now?: Date | string;
  registrationSlot?: ReactNode;
  teamsSlot?: ReactNode;
  discussionSlot?: ReactNode;
  className?: string;
}

const MINUTE = 60_000;
const subscribeNever = () => () => {};
const getClientMinute = (): number | null => Math.floor(Date.now() / MINUTE) * MINUTE;
const getServerMinute = (): number | null => null;

const useMoment = (now: Date | string | undefined): Date | undefined => {
  const fixed = now == null ? null : new Date(now).getTime();
  const clientMinute = useSyncExternalStore(subscribeNever, getClientMinute, getServerMinute);
  const value = fixed ?? clientMinute;
  return useMemo(() => (value === null ? undefined : new Date(value)), [value]);
};

/**
 * Рендерит информацию слева, участие и обсуждение справа; на узком экране сохраняет этот порядок.
 * Переданный now задаёт общий момент для всех блоков и сохраняет совпадение серверного HTML с гидратацией;
 * без него зависящие от времени блоки появляются после монтирования. Слоты записи, команд и обсуждения
 * сохраняют свои проверки доступа; без teamsSlot показываются стандартные команды встречи.
 */
export const EventDetails = ({
  event,
  now,
  registrationSlot,
  teamsSlot,
  discussionSlot,
  className,
}: IEventDetailsProps) => {
  const moment = useMoment(now);

  return (
    <div className={cn('flex flex-col gap-6 text-foreground', className)}>
      <EventHeader event={event} now={moment} />
      <div className="sl-event-layout">
        <section className="sl-event-column" aria-labelledby={`event-info-${event.id}`}>
          <header className="sl-event-section-heading">
            <h2 id={`event-info-${event.id}`}>Информация</h2>
          </header>
          <div className="sl-event-column__body">
            <EventBanners event={event} now={moment} />
            {event.description && (
              <p className="text-body-large whitespace-pre-line wrap-break-word">{event.description}</p>
            )}
            <EventFacts event={event} />
            <EventWhere event={event} />
            {moment && <EventPrivateInfo event={event} now={moment} />}
            <EventParticipants event={event} now={moment} />
          </div>
        </section>
        <div className="sl-event-sidebar">
          <section className="sl-event-column sl-event-column--join" aria-labelledby={`event-join-${event.id}`}>
            <header className="sl-event-section-heading">
              <h2 id={`event-join-${event.id}`}>Участие</h2>
            </header>
            <div className="sl-event-column__body">
              {registrationSlot}
              {teamsSlot ?? <EventTeams key={event.id} event={event} now={moment} />}
            </div>
          </section>
          {discussionSlot && (
            <div className="sl-event-column sl-event-discussion">
              <div className="sl-event-column__body">{discussionSlot}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
