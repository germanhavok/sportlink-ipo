'use client';

import type { IEvent } from '@/entities/event';
import { isUpcomingEvent, useOrganizerNow } from '@/features/organizer-cabinet';
import { getEventInvitesQueryOptions } from '@/shared/api/invites/api/getEventInvites';
import { getPostCreateInviteMutationOptions } from '@/shared/api/invites/api/postCreateInvite';
import { getInviteErrorMessage } from '@/shared/api/invites/model/errors';
import { cn } from '@/shared/lib/cn';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Link as LinkIcon, PersonPlus } from '@gravity-ui/icons';
import { Alert, Button } from '@heroui/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import type { IInvite } from '../model/invites';
import { InviteCreatedPanel } from './InviteCreatedPanel';
import { InviteCreateForm } from './InviteCreateForm';
import { InvitesList } from './InvitesList';

export interface IInvitesBlockProps {
  event: IEvent;
  className?: string;
}

type IStep = { name: 'idle' } | { name: 'form' } | { name: 'created'; invite: IInvite };

/**
 * Рендерит создание, копирование и отзыв приглашений для организатора мероприятия.
 * После окончания или отмены сохраняет список ссылок и отзыв, скрывая создание.
 * Если созданная ссылка перестала действовать, убирает панель копирования; после создания переносит на неё фокус.
 * При переходе из списка мероприятий прокручивает к блоку по якорю после загрузки данных.
 */
export const InvitesBlock = ({ event, className }: IInvitesBlockProps) => {
  const titleId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const now = useOrganizerNow();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<IStep>({ name: 'idle' });
  const createdRef = useRef<HTMLDivElement>(null);
  const { mutate, isPending, error, reset } = useMutation(getPostCreateInviteMutationOptions(queryClient));
  const invites = useQuery(getEventInvitesQueryOptions(event.id));
  const created = step.name === 'created' ? step.invite : undefined;
  const createdId = created?.id;
  const createdListed = createdId === undefined ? undefined : invites.data?.find((item) => item.id === createdId);
  const isCreatedGone = createdListed !== undefined && createdListed.state !== 'active';
  const activeStep: IStep = isCreatedGone ? { name: 'idle' } : step;

  useEffect(() => {
    if (createdId !== undefined) createdRef.current?.focus();
  }, [createdId]);

  useEffect(() => {
    if (window.location.hash === '#event-invites') sectionRef.current?.scrollIntoView();
  }, [event.id]);

  const canCreate = isUpcomingEvent(event, now);

  const openForm = () => {
    reset();
    setStep({ name: 'form' });
  };

  const closeForm = () => {
    reset();
    setStep({ name: 'idle' });
  };

  return (
    <section
      id="event-invites"
      ref={sectionRef}
      aria-labelledby={titleId}
      className={cn('flex flex-col gap-5 rounded-2xl border border-zinc-200 bg-background p-5', className)}
    >
      <div className="flex items-start gap-3">
        <LinkIcon aria-hidden="true" width={24} height={24} className="mt-0.5 shrink-0 text-accent" />
        <div>
          <h2 id={titleId} className="text-xl font-semibold">
            Приглашения по ссылке
          </h2>
          <p className="mt-1 text-base text-zinc-600">
            Отправьте личную ссылку тому, кого хотите позвать: он войдёт и сразу будет записан, без заявки.
          </p>
        </div>
      </div>

      {!canCreate && (
        <p role="status" className="text-base text-zinc-600">
          Создавать приглашения можно только для опубликованного мероприятия, которое ещё не закончилось. Ранее
          созданные ссылки можно отозвать ниже.
        </p>
      )}

      {canCreate && event.spotsLeft !== null && event.spotsLeft <= 0 && (
        <Alert status="warning" className="w-full">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description className="text-base">
              Свободных мест сейчас нет: по ссылке запишутся, только если кто-то освободит место.
            </Alert.Description>
          </Alert.Content>
        </Alert>
      )}

      {canCreate && activeStep.name === 'idle' && (
        <Button type="button" className={cn(primaryButtonClassName, 'w-full tablet-sm:w-fit')} onPress={openForm}>
          <PersonPlus aria-hidden="true" />
          Пригласить по ссылке
        </Button>
      )}

      {canCreate && activeStep.name === 'form' && (
        <InviteCreateForm
          event={event}
          now={now}
          isPending={isPending}
          errorMessage={error ? getInviteErrorMessage(error, 'create') : undefined}
          onCancel={closeForm}
          onSubmit={(body) =>
            mutate({ eventId: event.id, body }, { onSuccess: (invite) => setStep({ name: 'created', invite }) })
          }
        />
      )}

      {canCreate && activeStep.name === 'created' && (
        <div ref={createdRef} tabIndex={-1} className="outline-none focus-visible:outline-solid">
          <InviteCreatedPanel invite={activeStep.invite} event={event} onCreateAnother={openForm} />
        </div>
      )}

      <InvitesList event={event} />
    </section>
  );
};
