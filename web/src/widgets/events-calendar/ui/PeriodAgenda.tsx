'use client';

import type { IEvent } from '@/entities/event';
import { useBrowserTimeZone } from '@/shared/ui/EventTime';
import { addDays, formatDayLabel, getShortPeriodRange, toDayKey, toEventDayKey } from '../model/month';
import { CalendarList } from './CalendarList';

interface IPeriodAgendaProps {
  date: Date;
  view: 'day' | 'week';
  events: IEvent[];
  onOpen: (event: IEvent) => void;
}

/** Показывает все встречи дня или недели по дням без ограничения числа карточек. */
export const PeriodAgenda = ({ date, view, events, onOpen }: IPeriodAgendaProps) => {
  const timeZone = useBrowserTimeZone();
  const { from } = getShortPeriodRange(date, view);
  const days = Array.from({ length: view === 'week' ? 7 : 1 }, (_, index) => addDays(from, index));

  return (
    <div className="flex flex-col gap-6">
      {days.map((day) => {
        const key = toDayKey(day);
        const items = events.filter((event) => toEventDayKey(event, timeZone) === key);
        return (
          <section key={key} aria-label={formatDayLabel(day)} className="flex flex-col gap-3">
            <h3 className="text-subtitle font-semibold first-letter:uppercase">
              <time dateTime={key}>{formatDayLabel(day)}</time>
            </h3>
            {items.length > 0 ? (
              <CalendarList events={items} onOpen={onOpen} />
            ) : (
              <p className="text-base text-muted">Мероприятий нет</p>
            )}
          </section>
        );
      })}
    </div>
  );
};
