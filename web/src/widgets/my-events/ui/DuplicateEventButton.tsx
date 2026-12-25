'use client';

import type { IEvent } from '@/entities/event';
import { useDuplicateEventStore } from '@/features/duplicate-event';
import { cn } from '@/shared/lib/cn';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';

export interface IDuplicateEventButtonProps {
  event: IEvent;
  className?: string;
}

/** Открывает окно повтора мероприятия на новую дату; доступно и для прошедшего, и для отменённого. */
export const DuplicateEventButton = ({ event, className }: IDuplicateEventButtonProps) => {
  const openDuplicate = useDuplicateEventStore((store) => store.open);

  return (
    <Button
      type="button"
      className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-fit', className)}
      onPress={() => openDuplicate(event)}
      aria-label={`Повторить мероприятие «${event.title}»`}
    >
      Повторить мероприятие
    </Button>
  );
};
