import type { IEventDto } from '@/entities/event';
import { getOrganizationRoute } from '@/shared/lib/constants/routesEnum';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { CircleCheckFill } from '@gravity-ui/icons';
import { useId } from 'react';

export interface IEventOrganizerProps {
  event: IEventDto;
  className?: string;
}

/** Организатор: организация — ссылкой и с отметкой проверки, частное лицо — просто имя. */
export const EventOrganizer = ({ event, className }: IEventOrganizerProps) => {
  const titleId = useId();
  const { organization } = event;

  return (
    <section className={className} aria-labelledby={titleId}>
      <h2 id={titleId} className="text-lg font-semibold text-foreground">
        Организатор
      </h2>
      {organization ? (
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <TransitionLink
            href={getOrganizationRoute(organization.id)}
            className="flex min-h-12 items-center rounded-md text-body-large font-medium wrap-break-word text-foreground underline underline-offset-4 hover:text-accent outline-none focus-visible:outline-solid focus-visible:outline-(length:--sl-focus-width) focus-visible:outline-offset-(--sl-focus-offset) focus-visible:outline-focus"
          >
            {organization.name}
          </TransitionLink>
          {organization.verified && (
            <span className="inline-flex items-center gap-1.5 text-base font-medium text-foreground">
              <CircleCheckFill width={18} height={18} className="shrink-0 text-(--sl-success)" aria-hidden="true" />
              Проверенная организация
            </span>
          )}
        </div>
      ) : (
        <p className="mt-1 text-body-large wrap-break-word text-foreground">{event.organizer.name}</p>
      )}
    </section>
  );
};
