'use client';

import type { IEvent } from '@/entities/event';
import { cn } from '@/shared/lib/cn';
import { getMyEventRoute } from '@/shared/lib/constants/routesEnum';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Pencil, TrashBin } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useId } from 'react';
import { useCancelEventModalStore } from '../model/cancelEventModalStore';
import { getOrganizerActions } from '../model/organizerCabinet';

export interface IOrganizerActionsProps {
  event: IEvent;
  now: Date;
}

const getMyEventEditRoute = (id: number) => `${getMyEventRoute(id)}/edit`;

/**
 * «Изменить» и «Отменить мероприятие». После начала кнопки остаются на месте неактивными, а причина написана
 * рядом текстом: подсказка при наведении недоступна на телефоне. Отменённое и снятое мероприятие действий не имеет —
 * причина показана в сводке.
 */
export const OrganizerActions = ({ event, now }: IOrganizerActionsProps) => {
  const openCancel = useCancelEventModalStore((store) => store.open);
  const hintId = useId();
  const actions = getOrganizerActions(event, now);

  if (event.status !== 'published') return null;

  const hint = actions.editDisabledReason ?? actions.cancelDisabledReason;

  return (
    <section aria-label="Действия с мероприятием" className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 tablet-sm:flex-row">
        {actions.canEdit ? (
          <TransitionLink
            href={getMyEventEditRoute(event.id)}
            className={cn(primaryButtonClassName, 'w-full tablet-sm:w-auto')}
          >
            <Pencil aria-hidden="true" />
            Изменить
          </TransitionLink>
        ) : (
          <Button
            type="button"
            isDisabled
            aria-describedby={hintId}
            className={cn(primaryButtonClassName, 'w-full tablet-sm:w-auto')}
          >
            <Pencil aria-hidden="true" />
            Изменить
          </Button>
        )}
        <Button
          type="button"
          isDisabled={!actions.canCancel}
          aria-describedby={hint ? hintId : undefined}
          className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto')}
          onPress={() => openCancel(event.id)}
        >
          <TrashBin aria-hidden="true" />
          Отменить мероприятие
        </Button>
      </div>
      {hint && (
        <p id={hintId} className="text-base text-zinc-700">
          {hint}
        </p>
      )}
    </section>
  );
};
