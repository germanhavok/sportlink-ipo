import { EVENT_FORMAT_LABELS, getEventStatusView, REGISTRATION_MODE_LABELS } from '@/entities/event';
import { getEventSportName } from '@/entities/sport';
import { cn } from '@/shared/lib/cn';
import { getOrganizationRoute } from '@/shared/lib/constants/routesEnum';
import { CardFacts, type ICardFact } from '@/shared/ui/CardFacts';
import { EventTime } from '@/shared/ui/EventTime';
import { StatusBadge } from '@/shared/ui/StatusBadge';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { formatFree } from '../model/inviteForm';
import type { IInvitePreview } from '../model/invites';

export interface IInviteCardProps {
  preview: IInvitePreview;
  className?: string;
}

const getWhere = (event: IInvitePreview['event']) =>
  event.locationType === 'online' ? ['Онлайн', event.onlinePlatform].filter(Boolean).join(', ') : event.location;

const formatSpotsLeft = (capacity: number | null, taken: number) => {
  const { text } = formatFree(capacity, taken);
  return text ? ` · ${text}` : '';
};

/** Рендерит приглашение с видом спорта, характеристиками встречи, приглашающим и доступной командой или ролью. */
export const InviteCard = ({ preview, className }: IInviteCardProps) => {
  const { event, team, roleSlot, label } = preview;
  const organization = event.organization;
  const statusView = getEventStatusView(event);
  const showStatus = event.status !== 'published';

  const rows: ICardFact[] = [
    { label: 'Дата и время', value: <EventTime startsAt={event.startsAt} locationType={event.locationType} /> },
    { label: 'Место проведения', value: getWhere(event) || 'Не указано' },
    { label: 'Формат', value: EVENT_FORMAT_LABELS[event.format] },
    { label: 'Способ записи', value: REGISTRATION_MODE_LABELS[event.registrationMode] },
    {
      label: 'Приглашает',
      value: organization ? (
        <TransitionLink
          href={getOrganizationRoute(organization.id)}
          className="inline-flex min-h-11 items-center underline underline-offset-4"
        >
          {organization.name}
        </TransitionLink>
      ) : (
        event.organizer.name
      ),
    },
    ...(team ? [{ label: 'Команда', value: `${team.name}${formatSpotsLeft(team.capacity, team.taken)}` }] : []),
    ...(roleSlot
      ? [{ label: 'Роль', value: `${roleSlot.name}${formatSpotsLeft(roleSlot.capacity, roleSlot.taken)}` }]
      : []),
  ];

  return (
    <section aria-labelledby="invite-event-title" className={cn('sl-activity', className)}>
      <p className="sl-activity__sport">{getEventSportName(event)}</p>
      <h1 id="invite-event-title" className="text-title font-semibold wrap-break-word text-foreground">
        {event.title}
      </h1>
      <div className="flex flex-col items-start gap-2">
        <p className="text-base font-medium text-zinc-600">
          Приглашение{label?.trim() ? `: ${label.trim()}` : ' на мероприятие'}
        </p>
        {showStatus && (
          <StatusBadge tone={statusView.tone} icon={statusView.icon}>
            {statusView.text}
          </StatusBadge>
        )}
      </div>
      <CardFacts rows={rows} />
    </section>
  );
};
