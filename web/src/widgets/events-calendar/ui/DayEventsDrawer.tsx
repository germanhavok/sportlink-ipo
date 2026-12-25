'use client';

import { EventTime } from '@/shared/ui/EventTime';

import { SpecialGroupBadge } from '@/entities/event';
import { getEventSportName } from '@/entities/sport';

import { EVENT_FORMAT_LABELS, type IEvent } from '@/entities/event';
import { cn } from '@/shared/lib/cn';
import { Button, Drawer } from '@heroui/react';
import { formatDayLabel } from '../model/month';
import { focusRingClassName } from './CalendarSegment';

interface IDayEventsDrawerProps {
  /** День, чьи мероприятия показаны; без него панель закрыта. */
  date?: Date;
  events: IEvent[];
  onClose: () => void;
  onOpen: (event: IEvent) => void;
}

/** Все мероприятия одного дня справа от календаря — для дней, где в ячейке не хватает места. */
export const DayEventsDrawer = ({ date, events, onClose, onOpen }: IDayEventsDrawerProps) => (
  <Drawer.Root
    isOpen={!!date}
    onOpenChange={(open) => {
      if (!open) onClose();
    }}
  >
    <Drawer.Backdrop className="bg-foreground/30">
      <Drawer.Content placement="right">
        <Drawer.Dialog className="flex h-full w-full max-w-md flex-col bg-surface p-5 text-foreground tablet-md:p-8">
          <Drawer.CloseTrigger
            aria-label="Закрыть список мероприятий"
            className={cn('end-1.5 top-1.5 size-12 min-w-12', focusRingClassName)}
          />
          {date && (
            <>
              <Drawer.Header>
                <Drawer.Heading className="pr-10 text-subtitle font-semibold wrap-break-word first-letter:uppercase">
                  {formatDayLabel(date)}
                </Drawer.Heading>
                <p className="text-base text-muted">Мероприятий: {events.length}</p>
              </Drawer.Header>
              <Drawer.Body className="overflow-y-auto">
                <ul aria-label="Мероприятия дня" className="flex flex-col gap-2">
                  {events.map((event) => (
                    <li key={event.id}>
                      <Button
                        aria-haspopup="dialog"
                        onPress={() => onOpen(event)}
                        className={cn(
                          'h-auto min-h-12 w-full min-w-0 flex-col items-start justify-start gap-1 rounded-xl border border-border bg-surface px-4 py-3',
                          'text-left text-base font-normal whitespace-normal text-foreground hover:border-accent hover:bg-accent/10',
                          focusRingClassName,
                        )}
                      >
                        <span className="flex max-w-full flex-wrap items-baseline gap-x-2 text-sm text-muted">
                          <EventTime
                            startsAt={event.startsAt}
                            locationType={event.locationType}
                            className="font-semibold tabular-nums text-foreground"
                          />
                          <span className="min-w-0 wrap-break-word">
                            {getEventSportName(event)} · {EVENT_FORMAT_LABELS[event.format]}
                          </span>
                        </span>
                        <span className="max-w-full font-semibold wrap-break-word">{event.title}</span>
                        <SpecialGroupBadge event={event} />
                      </Button>
                    </li>
                  ))}
                </ul>
              </Drawer.Body>
            </>
          )}
        </Drawer.Dialog>
      </Drawer.Content>
    </Drawer.Backdrop>
  </Drawer.Root>
);
