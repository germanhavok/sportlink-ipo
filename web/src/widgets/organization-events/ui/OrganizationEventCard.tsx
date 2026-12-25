import {
  EVENT_FORMAT_LABELS,
  EVENT_STATUS_LABELS,
  getEventStatusView,
  REGISTRATION_MODE_LABELS,
  SpecialGroupBadge,
} from '@/entities/event';
import { isEventOrganizationVerified, VerifiedOrganizationBadge } from '@/entities/organization';
import { getEventSportName } from '@/entities/sport';
import type { IListedEvent } from '@/shared/api/events/model/types';
import { cn } from '@/shared/lib/cn';
import { getEventRoute } from '@/shared/lib/constants/routesEnum';
import { CardFacts } from '@/shared/ui/CardFacts';
import { EventTime } from '@/shared/ui/EventTime';
import { StatusBadge } from '@/shared/ui/StatusBadge';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { ArrowRight } from '@gravity-ui/icons';

export interface IOrganizationEventCardProps {
  event: IListedEvent;
  organizationApproved: boolean;
  headingLevel?: 'h3' | 'h4';
  className?: string;
}

/**
 * Рендерит встречу организации с характеристиками, статусом и ссылкой на страницу.
 * `organizationApproved` задаёт запасное значение верификации, `headingLevel` сохраняет иерархию блока.
 */
export const OrganizationEventCard = ({
  event,
  organizationApproved,
  headingLevel: Heading = 'h3',
  className,
}: IOrganizationEventCardProps) => {
  const status = getEventStatusView(event);
  const showStatus = status.text !== EVENT_STATUS_LABELS.published;
  const isVerified = isEventOrganizationVerified(event, organizationApproved);

  return (
    <li className={cn('sl-activity sl-event-card', className)}>
      <div className="sl-card__top">
        <p className="sl-activity__sport">{getEventSportName(event)}</p>
        <TransitionLink href={getEventRoute(event.id)} className={cn(primaryButtonClassName, 'sl-card__action')}>
          О встрече
          <ArrowRight width={18} height={18} className="shrink-0" aria-hidden="true" />
          <span className="sr-only">: {event.title}</span>
        </TransitionLink>
      </div>
      <Heading className="text-subtitle font-semibold wrap-break-word text-foreground">
        <TransitionLink
          href={getEventRoute(event.id)}
          className="underline-offset-4 hover:underline focus-visible:underline"
        >
          {event.title}
        </TransitionLink>
      </Heading>
      {(showStatus || isVerified) && (
        <div className="flex flex-wrap gap-2">
          {showStatus && (
            <StatusBadge tone={status.tone} icon={status.icon}>
              {status.text}
            </StatusBadge>
          )}
          {isVerified && <VerifiedOrganizationBadge />}
        </div>
      )}
      <SpecialGroupBadge event={event} />
      <CardFacts
        rows={[
          {
            label: 'Дата и время',
            value: <EventTime startsAt={event.startsAt} locationType={event.locationType} />,
          },
          {
            label: 'Место проведения',
            value:
              event.locationType === 'online'
                ? ['Онлайн', event.onlinePlatform?.trim()].filter(Boolean).join(' · ')
                : event.location || 'Не указано',
          },
          { label: 'Формат', value: EVENT_FORMAT_LABELS[event.format] },
          { label: 'Способ записи', value: REGISTRATION_MODE_LABELS[event.registrationMode] },
          {
            label: 'Участники',
            value:
              event.maxParticipants === null
                ? `${event.participantsCount} · без ограничения`
                : `${event.participantsCount} из ${event.maxParticipants}`,
          },
        ]}
      />
    </li>
  );
};
