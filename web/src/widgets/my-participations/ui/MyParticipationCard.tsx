import { ParticipantBadges, SpecialGroupBadge } from '@/entities/event';
import { cn } from '@/shared/lib/cn';
import { getEventRoute } from '@/shared/lib/constants/routesEnum';
import { CardFacts } from '@/shared/ui/CardFacts';
import { EventTime } from '@/shared/ui/EventTime';
import { StatusBadge } from '@/shared/ui/StatusBadge';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { ArrowRight } from '@gravity-ui/icons';
import type { IMyParticipationCard } from '../model/getMyParticipationCard';
import { EventRatingQuestion } from './EventRatingQuestion';

export interface IMyParticipationCardProps {
  card: IMyParticipationCard;
  className?: string;
}

/**
 * Рендерит вид спорта, название, характеристики встречи, статус записи и личные отметки.
 * У снятого мероприятия страница недоступна, поэтому вместо ссылки остаётся плашка с причиной.
 * Передаёт серверную оценку в вопрос об участии; после ответа он обновляет записи и подборку.
 */
export const MyParticipationCard = ({ card, className }: IMyParticipationCardProps) => {
  const { participationStatus, eventBanner } = card;

  return (
    <li className={cn('sl-activity sl-event-card', className)}>
      <div className="sl-card__top">
        <p className="sl-activity__sport">{card.sportName}</p>
        {card.isEventLinkActive && (
          <TransitionLink href={getEventRoute(card.eventId)} className={cn(primaryButtonClassName, 'sl-card__action')}>
            О встрече
            <ArrowRight width={18} height={18} className="shrink-0" aria-hidden="true" />
            <span className="sr-only">: {card.title}</span>
          </TransitionLink>
        )}
      </div>

      <h2 className="text-subtitle font-semibold wrap-break-word text-foreground">
        {card.isEventLinkActive ? (
          <TransitionLink
            href={getEventRoute(card.eventId)}
            className="underline-offset-4 hover:underline focus-visible:underline"
          >
            {card.title}
          </TransitionLink>
        ) : (
          card.title
        )}
      </h2>

      <div className="flex flex-col items-start gap-2">
        <StatusBadge tone={participationStatus.tone} icon={participationStatus.icon}>
          {participationStatus.text}
        </StatusBadge>
        {eventBanner && (
          <StatusBadge tone={eventBanner.tone} icon={eventBanner.icon}>
            {eventBanner.text}
          </StatusBadge>
        )}
      </div>

      <SpecialGroupBadge event={card} />
      <ParticipantBadges participation={card} />

      <CardFacts
        rows={[
          { label: 'Дата и время', value: <EventTime startsAt={card.startsAt} locationType={card.locationType} /> },
          { label: 'Место проведения', value: card.placeText || 'Не указано' },
        ]}
      />

      {card.canRate && <EventRatingQuestion eventId={card.eventId} eventTitle={card.title} rating={card.rating} />}
    </li>
  );
};
