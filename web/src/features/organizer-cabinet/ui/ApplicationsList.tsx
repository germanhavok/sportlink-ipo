'use client';

import { EventTime } from '@/shared/ui/EventTime';

import { ParticipantBadges, SKILL_LEVEL_LABELS, type IEvent } from '@/entities/event';
import { getApiErrorDetails, getApiErrorStatus } from '@/shared/api/errors';
import type { IEventParticipationsPage, IOrganizerParticipation } from '@/shared/api/events/api/getEventParticipations';
import { getPostApproveParticipationMutationOptions } from '@/shared/api/events/api/postApproveParticipation';
import { getOrganizerErrorMessage } from '@/shared/api/events/model/organizerErrors';
import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { getOrganizerActions } from '../model/organizerCabinet';
import { useParticipationPages } from '../model/useParticipationPages';
import { ParticipationListFrame } from './ParticipationListFrame';
import { RejectModal } from './RejectModal';

export interface IApplicationsListProps {
  eventId: number;
  event: Pick<IEvent, 'status' | 'startsAt' | 'endsAt' | 'cancelReason' | 'moderationReason'>;
  className?: string;
}

// Окно отказа закрывается с анимацией и возвращает фокус на кнопку, которой уже нет в списке; фокус на заголовок ставим позже.
const FOCUS_AFTER_MODAL_MS = 300;

const NO_SEATS_HINT = ' Увеличьте лимит в «Изменить» или отклоните заявку.';

// Подсказка нужна только когда 409 именно про места, а не про уже обработанную заявку.
const getApproveErrorMessage = (error: unknown): string => {
  const message = getOrganizerErrorMessage(error, 'approve');
  return getApiErrorStatus(error) === 409 && /мест/i.test(message)
    ? `${message.replace(/\.$/, '')}.${NO_SEATS_HINT}`
    : message;
};

interface IApplicationItemProps {
  eventId: number;
  application: IEventParticipationsPage['items'][number];
  canDecide: boolean;
  onApproved: (application: IOrganizerParticipation) => void;
  onReject: (application: IOrganizerParticipation) => void;
}

/** Рендерит заявку с уровнем участника и действиями организатора; после решения обновляет состав и счётчики. */
const ApplicationItem = ({ eventId, application, canDecide, onApproved, onReject }: IApplicationItemProps) => {
  const queryClient = useQueryClient();
  const { mutate, isPending, error } = useMutation(
    getPostApproveParticipationMutationOptions(queryClient, { onSuccess: () => onApproved(application) }),
  );

  const handleApprove = () => {
    if (isPending) return;
    mutate({ eventId, participationId: application.id });
  };

  return (
    <li className="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-background p-4 tablet-md:p-6">
      <div className="flex flex-col gap-1">
        <h3 className="text-body-large font-semibold wrap-break-word text-foreground">{application.user.name}</h3>
        <p className="text-base text-zinc-600">
          Уровень: {application.level ? SKILL_LEVEL_LABELS[application.level] : 'не указан'}
        </p>
        <p className="text-base text-zinc-600">
          Подана <EventTime startsAt={application.createdAt} />
        </p>
        <ParticipantBadges participation={application} showOrganizerHint />
      </div>

      {application.message && (
        <div className="flex flex-col gap-1">
          <p className="text-base font-medium text-zinc-600">Сообщение</p>
          <p className="text-body-large wrap-break-word whitespace-pre-line text-foreground">{application.message}</p>
        </div>
      )}
      {application.answer && (
        <div className="flex flex-col gap-1">
          <p className="text-base font-medium text-zinc-600">Ответ на вопрос</p>
          <p className="text-body-large wrap-break-word whitespace-pre-line text-foreground">{application.answer}</p>
        </div>
      )}

      {error && <ErrorAlert message={getApproveErrorMessage(error)} details={getApiErrorDetails(error)} />}

      {canDecide && (
        <div className="flex flex-col gap-3 tablet-sm:flex-row">
          <Button
            type="button"
            className={cn(primaryButtonClassName, 'w-full tablet-sm:w-auto')}
            isPending={isPending}
            aria-label={`Принять заявку: ${application.user.name}`}
            onPress={handleApprove}
          >
            {isPending ? 'Принимаем…' : 'Принять'}
          </Button>
          <Button
            type="button"
            className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto')}
            isDisabled={isPending}
            aria-label={`Отклонить заявку: ${application.user.name}`}
            onPress={() => onReject(application)}
          >
            Отклонить
          </Button>
        </div>
      )}
    </li>
  );
};

/**
 * Заявки на рассмотрении: решение по каждой — «Принять» или «Отклонить» (с необязательной причиной).
 * После решения список перечитывается вместе со счётчиками, а фокус уходит на заголовок раздела.
 */
export const ApplicationsList = ({ eventId, event, className }: IApplicationsListProps) => {
  const pages = useParticipationPages(eventId, 'pending');
  const [rejecting, setRejecting] = useState<IOrganizerParticipation | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusTimer = useRef<number | undefined>(undefined);
  const { canModerateApplications, statusNotice } = getOrganizerActions(event);

  useEffect(() => () => window.clearTimeout(focusTimer.current), []);

  const afterDecision = (message: string, delay: number) => {
    setNotice(message);
    window.clearTimeout(focusTimer.current);
    focusTimer.current = window.setTimeout(() => headingRef.current?.focus(), delay);
  };

  const note = !canModerateApplications ? (
    <p>{statusNotice ?? 'Мероприятие уже закончилось — заявки больше не рассматриваются.'}</p>
  ) : null;

  return (
    <>
      <ParticipationListFrame
        id={`applications-${eventId}`}
        title="Заявки"
        pages={pages}
        className={className}
        headingRef={headingRef}
        loadingLabel="Загружаем заявки"
        skeletonClassName="h-44 w-full rounded-xl"
        errorTitle="Не удалось загрузить заявки"
        emptyText="Новых заявок нет. Когда кто-то подаст заявку, она появится здесь."
        note={
          <>
            <p>
              Заявки не занимают места. После принятия участник появится в составе, а счётчик занятых мест увеличится.
            </p>
            {note}
            <p role="status" className={cn(notice ? 'font-medium text-foreground' : 'sr-only')}>
              {notice}
            </p>
          </>
        }
      >
        <ul className="flex flex-col gap-4">
          {pages.items.map((application) => (
            <ApplicationItem
              key={application.id}
              eventId={eventId}
              application={application}
              canDecide={canModerateApplications}
              onApproved={(approved) => afterDecision(`Заявка принята: ${approved.user.name}`, 0)}
              onReject={setRejecting}
            />
          ))}
        </ul>
      </ParticipationListFrame>
      <RejectModal
        eventId={eventId}
        application={rejecting}
        onClose={() => setRejecting(null)}
        onRejected={(rejected) => afterDecision(`Заявка отклонена: ${rejected.user.name}`, FOCUS_AFTER_MODAL_MS)}
      />
    </>
  );
};
