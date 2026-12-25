'use client';

import { useBrowserTimeZone } from '@/shared/ui/EventTime';

import type { IEvent } from '@/entities/event';
import { cn } from '@/shared/lib/cn';
import { Button } from '@heroui/react';
import { useState } from 'react';
import { buildMonthGrid, formatDayLabel, toDayKey, toEventDayKey, WEEKDAYS } from '../model/month';
import { focusRingClassName } from './CalendarSegment';
import { DayEventsDrawer } from './DayEventsDrawer';

const VISIBLE_EVENTS_PER_DAY = 3;

interface IMonthGridProps {
  month: Date;
  today: Date;
  events: IEvent[];
  selectedId?: number;
  onOpen: (event: IEvent) => void;
}

/** Показывает до трёх названий мероприятий в дне и счётчик остальных. Длинные названия обрезает многоточием. На узком экране сетка прокручивается внутри секции. */
export const MonthGrid = ({ month, today, events, selectedId, onOpen }: IMonthGridProps) => {
  const timeZone = useBrowserTimeZone();
  const eventsByDay = new Map<string, IEvent[]>();
  for (const event of events) {
    const key = toEventDayKey(event, timeZone);
    eventsByDay.set(key, [...(eventsByDay.get(key) ?? []), event]);
  }

  const [openDay, setOpenDay] = useState<Date>();
  const openDayEvents = openDay ? (eventsByDay.get(toDayKey(openDay)) ?? []) : [];

  return (
    <section aria-label="Календарная сетка" className="overflow-x-auto rounded-2xl border border-border bg-surface">
      <div className="grid min-w-[46rem] grid-cols-7 border-b border-border bg-surface-secondary" aria-hidden="true">
        {WEEKDAYS.map((day) => (
          <span key={day} className="px-3 py-2 text-sm font-semibold text-muted">
            {day}
          </span>
        ))}
      </div>
      <ol className="grid min-w-[46rem] grid-cols-7">
        {buildMonthGrid(month, today).map((cell, index) => {
          const dayEvents = eventsByDay.get(cell.key) ?? [];
          const hidden = dayEvents.length - VISIBLE_EVENTS_PER_DAY;

          return (
            <li
              key={cell.key}
              aria-label={`${formatDayLabel(cell.date)}. Мероприятий: ${dayEvents.length}`}
              className={cn(
                'flex min-h-36 min-w-0 flex-col gap-1 border-border p-1.5',
                index % 7 !== 6 && 'border-r',
                index < 35 && 'border-b',
                !cell.isInMonth && 'bg-surface-secondary text-muted',
              )}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  aria-current={cell.isToday ? 'date' : undefined}
                  className={cn(
                    'inline-flex size-8 shrink-0 items-center justify-center rounded-full text-base font-semibold',
                    cell.isToday && 'bg-accent text-accent-foreground',
                  )}
                >
                  {cell.date.getDate()}
                </span>
                {cell.isToday && <span className="truncate text-sm font-semibold text-accent">Сегодня</span>}
              </div>
              {dayEvents.slice(0, VISIBLE_EVENTS_PER_DAY).map((event) => (
                <Button
                  key={event.id}
                  aria-label={`Открыть мероприятие «${event.title}»`}
                  onPress={() => onOpen(event)}
                  className={cn(
                    'h-auto min-h-4 w-full min-w-0 flex-col items-stretch justify-center gap-0 rounded-lg px-2 py-1',
                    'border border-border bg-accent/15 text-left text-sm font-normal whitespace-normal text-foreground',
                    'hover:border-accent hover:bg-accent/15',
                    focusRingClassName,
                    event.id === selectedId && 'border-accent bg-accent/30',
                  )}
                >
                  <span className="truncate">{event.title}</span>
                </Button>
              ))}
              {hidden > 0 && (
                <Button
                  variant="ghost"
                  aria-label={`Показать все мероприятия дня: ${formatDayLabel(cell.date)}`}
                  aria-haspopup="dialog"
                  onPress={() => setOpenDay(cell.date)}
                  className={cn(
                    'h-auto min-h-12 w-full justify-start rounded-lg px-2 text-left text-sm font-semibold whitespace-normal text-accent underline underline-offset-4',
                    focusRingClassName,
                  )}
                >
                  +{hidden} ещё
                </Button>
              )}
            </li>
          );
        })}
      </ol>
      <DayEventsDrawer
        date={openDay}
        events={openDayEvents}
        onClose={() => setOpenDay(undefined)}
        onOpen={(event) => {
          setOpenDay(undefined);
          onOpen(event);
        }}
      />
    </section>
  );
};
