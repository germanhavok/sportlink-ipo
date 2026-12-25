'use client';

import {
  EVENT_FORMAT_LABELS,
  REGISTRATION_MODE_LABELS,
  SpecialGroupBadge,
  getEventStatusView,
  type IEvent,
} from '@/entities/event';
import { getEventSportName } from '@/entities/sport';
import { getOrganizerErrorMessage } from '@/shared/api/events/model/organizerErrors';
import { cn } from '@/shared/lib/cn';
import { ERoutesEnum, getMyEventRoute } from '@/shared/lib/constants/routesEnum';
import { CardFacts } from '@/shared/ui/CardFacts';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { EventTime } from '@/shared/ui/EventTime';
import { PageMessage } from '@/shared/ui/PageMessage';
import { Skeleton } from '@/shared/ui/Skeleton';
import { StatusBadge } from '@/shared/ui/StatusBadge';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { ArrowRight } from '@gravity-ui/icons';
import { Button, Tabs } from '@heroui/react';
import { useState, type ReactNode } from 'react';
import { formatBookedCount, splitUpcomingPast } from '../model/organizerCabinet';

type IOwnEventsTab = 'upcoming' | 'past';

export interface IOwnEventsListProps {
  events: IEvent[] | undefined;
  total?: number;
  isPending?: boolean;
  error?: unknown;
  onRetry?: () => void;
  canCreate?: boolean;
  renderCardAction?: (event: IEvent) => ReactNode;
  className?: string;
}

/**
 * Рендерит свои встречи во вкладках предстоящих и прошедших со ссылками на управление.
 * `events` до загрузки не задан, `total` учитывает усечённую выдачу, а `canCreate` скрывает создание у организации.
 * `renderCardAction` добавляет отдельное действие поверх ссылки карточки. Время разделения фиксируется при монтировании.
 * При полностью пустом списке показывает приглашение без вкладок и счётчиков.
 */
export const OwnEventsList = ({
  events,
  total,
  isPending = false,
  error,
  onRetry,
  canCreate = true,
  renderCardAction,
  className,
}: IOwnEventsListProps) => {
  const [tab, setTab] = useState<IOwnEventsTab>('upcoming');
  const [now] = useState(() => new Date());

  if (isPending) {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Загрузка списка мероприятий"
        className={cn('flex flex-col gap-4', className)}
      >
        <Skeleton loading className="h-12 w-72 max-w-full rounded-full" />
        <Skeleton loading count={2} className="h-40 w-full rounded-xl" containerClassName="gap-4" />
        <span className="sr-only">Загрузка списка мероприятий…</span>
      </div>
    );
  }

  if (error !== undefined && error !== null) {
    return (
      <div className={cn('flex flex-col items-start gap-3', className)}>
        <ErrorAlert title="Не удалось загрузить список" message={getOrganizerErrorMessage(error, 'load')} />
        {onRetry && (
          <Button className="min-h-11" onPress={onRetry}>
            Повторить
          </Button>
        )}
      </div>
    );
  }

  const { upcoming, past } = splitUpcomingPast(events ?? [], now);
  const hiddenCount = total !== undefined && events ? total - events.length : 0;

  if (events?.length === 0 && (total === undefined || total === 0)) {
    return (
      <PageMessage
        title="Предстоящих встреч нет"
        description={
          canCreate
            ? 'Создайте встречу: выберите вид спорта, формат и время — черновик появится в этом списке.'
            : 'Здесь появятся предстоящие мероприятия вашей организации.'
        }
        headingLevel="h2"
        className={className}
      >
        {canCreate && (
          <TransitionLink href={ERoutesEnum.CreateEvent} className={primaryButtonClassName}>
            Создать встречу
          </TransitionLink>
        )}
      </PageMessage>
    );
  }

  return (
    <div className={cn('flex flex-col gap-6', className)}>
      <Tabs selectedKey={tab} onSelectionChange={(key) => setTab(key as IOwnEventsTab)}>
        <Tabs.ListContainer>
          <Tabs.List aria-label="Мои мероприятия">
            <Tabs.Tab id="upcoming" className="min-h-11">
              Предстоящие ({upcoming.length})
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab id="past" className="min-h-11">
              Прошедшие ({past.length})
              <Tabs.Indicator />
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>
        <Tabs.Panel id="upcoming" className="pt-4">
          {upcoming.length > 0 ? (
            <EventCards events={upcoming} now={now} renderAction={renderCardAction} />
          ) : (
            <PageMessage
              title="Предстоящих встреч нет"
              description={
                canCreate
                  ? 'Создайте встречу: выберите вид спорта, формат и время — черновик появится в этом списке.'
                  : 'Здесь появятся предстоящие мероприятия вашей организации.'
              }
              headingLevel="h2"
            >
              {canCreate && (
                <TransitionLink href={ERoutesEnum.CreateEvent} className={primaryButtonClassName}>
                  Создать встречу
                </TransitionLink>
              )}
              {past.length > 0 && (
                <button type="button" className={secondaryButtonClassName} onClick={() => setTab('past')}>
                  Прошедшие ({past.length})
                </button>
              )}
            </PageMessage>
          )}
        </Tabs.Panel>
        <Tabs.Panel id="past" className="pt-4">
          {past.length > 0 ? (
            <EventCards events={past} now={now} renderAction={renderCardAction} />
          ) : (
            <PageMessage
              title="Прошедших встреч пока нет"
              description="Когда мероприятие закончится, его запись останется здесь — вместе со списком участников."
              headingLevel="h2"
            >
              {canCreate && (
                <TransitionLink href={ERoutesEnum.CreateEvent} className={primaryButtonClassName}>
                  Создать встречу
                </TransitionLink>
              )}
              {upcoming.length > 0 && (
                <button type="button" className={secondaryButtonClassName} onClick={() => setTab('upcoming')}>
                  Предстоящие ({upcoming.length})
                </button>
              )}
            </PageMessage>
          )}
        </Tabs.Panel>
      </Tabs>

      {hiddenCount > 0 && (
        <p className="text-base text-zinc-600">
          Показаны {events?.length} из {total} мероприятий.
        </p>
      )}
    </div>
  );
};

interface IEventCardsProps {
  events: IEvent[];
  now: Date;
  renderAction?: (event: IEvent) => ReactNode;
}

const EventCards = ({ events, now, renderAction }: IEventCardsProps) => (
  <ul className="flex flex-col gap-4">
    {events.map((event) => (
      <OwnEventCard key={event.id} event={event} now={now} action={renderAction?.(event)} />
    ))}
  </ul>
);

export interface IOwnEventCardProps {
  event: IEvent;
  now?: Date;
  action?: ReactNode;
  className?: string;
}

/**
 * Рендерит вид спорта, характеристики и статус своей встречи; целиком ведёт на управление.
 * Даёт отдельный переход к приглашениям по ссылке в управлении мероприятием.
 * Дополнительное `action` остаётся отдельным действием поверх ссылки карточки.
 */
export const OwnEventCard = ({ event, now = new Date(), action, className }: IOwnEventCardProps) => {
  const status = getEventStatusView(event, now);
  return (
    <li className={cn('sl-activity sl-event-card', className)}>
      <div className="sl-card__top">
        <p className="sl-activity__sport">{getEventSportName(event)}</p>
        <TransitionLink
          href={getMyEventRoute(event.id)}
          className={cn(primaryButtonClassName, 'sl-card__action relative z-10')}
        >
          Управлять
          <ArrowRight width={18} height={18} className="shrink-0" aria-hidden="true" />
          <span className="sr-only">: {event.title}</span>
        </TransitionLink>
      </div>
      <h2 className="text-subtitle font-semibold wrap-break-word text-foreground">
        <TransitionLink
          href={getMyEventRoute(event.id)}
          className="rounded-sm outline-none after:absolute after:inset-0 after:content-['']"
        >
          {event.title}
        </TransitionLink>
      </h2>
      <StatusBadge tone={status.tone}>{status.text}</StatusBadge>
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
          { label: 'Участники', value: formatBookedCount(event) },
        ]}
      />
      <div className="relative z-10 flex flex-col gap-3 tablet-sm:flex-row">
        <TransitionLink href={`${getMyEventRoute(event.id)}#event-invites`} className={secondaryButtonClassName}>
          Приглашения по ссылке<span className="sr-only">: {event.title}</span>
        </TransitionLink>
        {action}
      </div>
    </li>
  );
};
