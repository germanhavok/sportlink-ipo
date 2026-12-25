import { EVENT_FORMAT_LABELS, SpecialGroupBadge, type IEventDto } from '@/entities/event';
import { cn } from '@/shared/lib/cn';
import { getSportRoute } from '@/shared/lib/constants/routesEnum';
import { Skeleton } from '@/shared/ui/Skeleton';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { getEventHeaderStatus, getEventSportLabel, isCustomEventSport } from '../model/eventDetails';

export interface IEventStatusBadgeProps {
  event: IEventDto;
  now?: Date;
  size?: 'md' | 'lg';
}

/** Показывает статус текстом без пиктограммы; причины отмены и снятия остаются в баннере. Без now у опубликованной встречи статус появляется после монтирования. */
export const EventStatusBadge = ({ event, now }: IEventStatusBadgeProps) => {
  if (!now && event.status === 'published') {
    // Статус опубликованной встречи зависит от времени и появляется после монтирования: держим для него место
    return (
      <span role="status" aria-label="Определяем статус" className="inline-flex">
        <Skeleton loading className="h-7 w-28 rounded-(--sl-radius-pill)" containerClassName="w-28" />
      </span>
    );
  }
  const status = getEventHeaderStatus({ ...event, cancelReason: null, moderationReason: null }, now ?? new Date(0));
  return (
    <span className={cn('sl-event-header__status', `sl-event-header__status--${status.tone}`)}>{status.text}</span>
  );
};

export interface IEventHeaderProps {
  event: IEventDto;
  now?: Date;
  className?: string;
}

/** Рендерит вид спорта, формат и текстовый статус в компактной строке, название встречи — под ней. Переданный now определяет временной статус. */
export const EventHeader = ({ event, now, className }: IEventHeaderProps) => {
  const sportLabel = getEventSportLabel(event);
  const format = EVENT_FORMAT_LABELS[event.format];
  const sport = event.sport;
  const isOfficialSport = sport != null && !isCustomEventSport(event);

  return (
    <header className={cn('sl-event-header', className)}>
      <ul className="sl-event-header__meta" aria-label="Вид спорта, формат и статус">
        {sportLabel && (
          <li>
            {isOfficialSport && sport ? (
              <TransitionLink
                href={getSportRoute(sport.id)}
                className="-my-3 inline-flex min-h-12 items-center rounded-md font-medium text-foreground underline underline-offset-4 hover:text-accent outline-none focus-visible:outline-solid focus-visible:outline-(length:--sl-focus-width) focus-visible:outline-offset-(--sl-focus-offset) focus-visible:outline-focus"
              >
                {sportLabel}
              </TransitionLink>
            ) : (
              <span>{sportLabel}</span>
            )}
          </li>
        )}
        {format && <li>{format}</li>}
        <li>
          <EventStatusBadge event={event} now={now} />
        </li>
      </ul>
      <h1 className="text-title font-semibold wrap-break-word text-foreground">{event.title}</h1>
      <SpecialGroupBadge event={event} />
    </header>
  );
};
