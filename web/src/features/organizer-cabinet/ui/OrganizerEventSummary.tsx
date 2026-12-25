import type { IEvent } from '@/entities/event';
import {
  EVENT_FORMAT_LABELS,
  EVENT_STATUS_LABELS,
  getEventStatusView,
  REGISTRATION_MODE_LABELS,
  SpecialGroupBadge,
} from '@/entities/event';
import { getEventSportName } from '@/entities/sport';
import { cn } from '@/shared/lib/cn';
import { getEventRoute } from '@/shared/lib/constants/routesEnum';
import { EventTime } from '@/shared/ui/EventTime';
import { StatusBadge } from '@/shared/ui/StatusBadge';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { ArrowUpRightFromSquare } from '@gravity-ui/icons';
import { Alert } from '@heroui/react';
import { formatBookedCount } from '../model/organizerCabinet';

export interface IOrganizerEventSummaryProps {
  event: IEvent;
  now: Date;
}

const getWhere = (event: IEvent) =>
  event.locationType === 'online' ? ['Онлайн', event.onlinePlatform].filter(Boolean).join(', ') : event.location;

const StatusBanner = ({ event }: { event: IEvent }) => {
  if (event.status === 'published') return null;
  const cancelled = event.status === 'cancelled';
  const reason = (cancelled ? event.cancelReason : event.moderationReason)?.trim();

  return (
    <Alert status={cancelled ? 'warning' : 'danger'} className="w-full">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title className="text-base font-semibold">
          {cancelled ? 'Вы отменили это мероприятие' : EVENT_STATUS_LABELS[event.status]}
        </Alert.Title>
        <Alert.Description className="text-base wrap-break-word">
          {reason ? `Причина: ${reason.replace(/[.!?…]+$/, '')}.` : 'Причина не указана.'} Изменить или отменить
          мероприятие уже нельзя.
        </Alert.Description>
      </Alert.Content>
    </Alert>
  );
};

/** Сводка для организатора: статус текстом и значком, когда, где, сколько записано, причина отмены или снятия. */
export const OrganizerEventSummary = ({ event, now }: IOrganizerEventSummaryProps) => {
  const view = getEventStatusView(event, now);
  const statusText = event.status === 'published' ? view.text : EVENT_STATUS_LABELS[event.status];
  const isPublic = event.status === 'published' || event.status === 'cancelled';
  const rows = [
    { label: 'Когда', value: <EventTime startsAt={event.startsAt} locationType={event.locationType} /> },
    { label: 'Где', value: getWhere(event) },
    { label: 'Вид спорта', value: getEventSportName(event) },
    {
      label: 'Формат',
      value: `${EVENT_FORMAT_LABELS[event.format]} · ${REGISTRATION_MODE_LABELS[event.registrationMode]}`,
    },
    { label: 'Участники', value: formatBookedCount(event) },
  ];

  return (
    <section aria-labelledby="organizer-event-title" className="flex flex-col gap-5">
      <div className="flex flex-col items-start gap-3">
        <StatusBadge tone={view.tone} icon={view.icon} size="lg">
          {statusText}
        </StatusBadge>
        <h1 id="organizer-event-title" className="text-title font-semibold wrap-break-word text-foreground">
          {event.title}
        </h1>
      </div>
      <SpecialGroupBadge event={event} />
      <StatusBanner event={event} />
      <dl className="grid grid-cols-1 gap-x-8 gap-y-4 tablet-sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.label} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-base text-zinc-600">{row.label}</dt>
            <dd className="text-body-large wrap-break-word text-foreground">{row.value}</dd>
          </div>
        ))}
      </dl>
      {isPublic && (
        <TransitionLink
          href={getEventRoute(event.id)}
          className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-fit')}
        >
          Открыть страницу мероприятия
          <ArrowUpRightFromSquare aria-hidden="true" />
        </TransitionLink>
      )}
    </section>
  );
};
