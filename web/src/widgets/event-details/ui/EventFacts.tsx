import type { IEventDto } from '@/entities/event';
import { getOrganizationRoute } from '@/shared/lib/constants/routesEnum';
import { CardFacts, type ICardFact } from '@/shared/ui/CardFacts';
import { EventTime } from '@/shared/ui/EventTime';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { formatEventDuration, getEventConditionItems } from '../model/eventDetails';

export interface IEventFactsProps {
  event: IEventDto;
}

/** Выводит дату, место, организатора и условия едиными строками характеристик, сохраняя полные тексты и настоящую ссылку организации. */
export const EventFacts = ({ event }: IEventFactsProps) => {
  const duration = formatEventDuration(event.startsAt, event.endsAt);
  const organization = event.organization;
  const rows: ICardFact[] = [
    {
      label: 'Дата и время',
      value: <EventTime startsAt={event.startsAt} locationType={event.locationType} />,
    },
    ...(duration ? [{ label: 'Длительность', value: duration }] : []),
    {
      label: 'Место',
      value:
        event.locationType === 'online'
          ? `Онлайн${event.onlinePlatform ? ` · ${event.onlinePlatform}` : ''}`
          : event.location,
    },
    {
      label: 'Организатор',
      value: organization ? (
        <span className="sl-event-facts__organization">
          <TransitionLink
            href={getOrganizationRoute(organization.id)}
            className="-my-3 inline-flex min-h-12 items-center rounded-md underline underline-offset-4 hover:text-accent outline-none focus-visible:outline-solid focus-visible:outline-(length:--sl-focus-width) focus-visible:outline-offset-(--sl-focus-offset) focus-visible:outline-focus"
          >
            {organization.name}
          </TransitionLink>
          {organization.verified && <span className="sl-event-facts__verified">Проверенная организация</span>}
        </span>
      ) : (
        event.organizer.name
      ),
    },
    ...(event.hostName ? [{ label: 'Ведущий', value: event.hostName }] : []),
    ...getEventConditionItems(event).map(({ label, value }) => ({ label, value })),
  ];

  return <CardFacts rows={rows} className="sl-event-facts" />;
};
