'use client';

import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorStatus } from '@/shared/api/errors';
import { getPublicProfileQueryOptions } from '@/shared/api/publicProfiles/api';
import type { IPublicProfileEvent } from '@/shared/api/publicProfiles/types';
import { cn } from '@/shared/lib/cn';
import { ERoutesEnum, getPublicEventRoute } from '@/shared/lib/constants/routesEnum';
import { EventTime } from '@/shared/ui/EventTime';
import { PageMessage } from '@/shared/ui/PageMessage';
import { Skeleton } from '@/shared/ui/Skeleton';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { ArrowRight } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { PublicInterests } from './PublicInterests';
import { PublicPersonAvatar } from './PublicPersonAvatar';

/** Фокус по контракту дизайна: толщина и отступ из токенов, цвет — `--focus` текущей темы. */
const focusRingClassName =
  'outline-none focus-visible:outline-solid focus-visible:outline-(length:--sl-focus-width) focus-visible:outline-offset-(--sl-focus-offset) focus-visible:outline-focus';
const sectionTitleClassName = 'text-heading font-semibold text-foreground';

interface IPublicEventsProps {
  events: IPublicProfileEvent[];
  /** Чья это страница: на своей странице «Пойти туда же» не имеет смысла, поэтому кнопка просто открывает встречу. */
  isOwner: boolean;
}

/** Ближайшие встречи участника: у каждой заметное действие «Пойти туда же», ведущее на страницу записи. */
const UpcomingEvents = ({ events, isOwner }: IPublicEventsProps) => {
  const titleId = useId();
  return (
    <section className="sl-panel flex min-w-0 flex-col gap-4" aria-labelledby={titleId}>
      <h2 id={titleId} className={sectionTitleClassName}>
        Посетите ближайшие встречи
      </h2>
      <ul className="flex flex-col divide-y divide-separator">
        {events.map((event) => (
          <li
            key={event.id}
            className="flex min-w-0 flex-col gap-4 py-5 first:pt-0 last:pb-0 tablet-md:flex-row tablet-md:items-center tablet-md:justify-between"
          >
            <div className="flex min-w-0 flex-col gap-1">
              <h3 className="text-lg font-semibold text-foreground wrap-anywhere">{event.title}</h3>
              <p className="text-base text-muted wrap-anywhere">
                {event.sport.name} · <EventTime startsAt={event.startsAt} />
              </p>
            </div>
            <TransitionLink
              href={getPublicEventRoute(event.id)}
              className={cn(
                isOwner ? secondaryButtonClassName : primaryButtonClassName,
                'w-full shrink-0 tablet-md:w-auto',
              )}
              aria-label={`${isOwner ? 'Открыть встречу' : 'Пойти туда же'}: ${event.title}`}
            >
              {isOwner ? 'Открыть встречу' : 'Пойти туда же'}
              <ArrowRight width={18} height={18} aria-hidden="true" />
            </TransitionLink>
          </li>
        ))}
      </ul>
    </section>
  );
};

/** Недавние прошедшие встречи: строка целиком ведёт на страницу встречи. */
const RecentEvents = ({ events }: { events: IPublicProfileEvent[] }) => {
  const titleId = useId();
  return (
    <section className="sl-panel flex min-w-0 flex-col gap-2" aria-labelledby={titleId}>
      <h2 id={titleId} className={sectionTitleClassName}>
        Недавние встречи
      </h2>
      <ul className="flex flex-col divide-y divide-separator">
        {events.map((event) => (
          <li key={event.id}>
            <TransitionLink
              href={getPublicEventRoute(event.id)}
              className={cn(
                'group flex min-h-12 min-w-0 items-center justify-between gap-4 rounded-(--sl-radius-control) py-4',
                focusRingClassName,
              )}
            >
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-lg font-semibold text-foreground underline-offset-4 wrap-anywhere group-hover:underline">
                  {event.title}
                </span>
                <span className="text-base text-muted wrap-anywhere">
                  {event.sport.name} · <EventTime startsAt={event.startsAt} />
                </span>
              </span>
              <ArrowRight width={20} height={20} className="shrink-0 text-muted" aria-hidden="true" />
            </TransitionLink>
          </li>
        ))}
      </ul>
    </section>
  );
};

/** Честное пустое состояние: публичных встреч нет — не придумываем их, а предлагаем найти свою. */
const NoPublicEvents = () => {
  const titleId = useId();
  return (
    <section className="sl-panel flex min-w-0 flex-col items-start gap-3" aria-labelledby={titleId}>
      <h2 id={titleId} className={sectionTitleClassName}>
        Встречи
      </h2>
      <p className="max-w-prose text-base text-muted">Здесь пока нет встреч, которые участник показывает публично.</p>
      <TransitionLink href={ERoutesEnum.Events} className={cn(secondaryButtonClassName, 'w-full mobile-lg:w-auto')}>
        Найти встречу
      </TransitionLink>
    </section>
  );
};

/** Рендерит публичную страницу без телефона, логина, предпочтений подбора и сведений о модерации. */
export const PublicProfilePage = ({ userId }: { userId: number }) => {
  const me = useQuery(getMeQueryOptions());
  const viewerId = me.isPending || me.isError ? undefined : (me.data?.id ?? null);
  const profile = useQuery(getPublicProfileQueryOptions(userId, viewerId));

  if (me.isPending || (viewerId !== undefined && profile.isPending))
    return (
      <div className="flex flex-col gap-6" aria-busy="true" role="status" aria-label="Загрузка публичной страницы">
        <Skeleton loading className="h-64 w-full rounded-(--sl-radius-card)" />
        <Skeleton loading className="h-48 w-full rounded-(--sl-radius-card)" />
        <span className="sr-only">Загружаем публичную страницу…</span>
      </div>
    );
  if (getApiErrorStatus(profile.error) === 404)
    return (
      <PageMessage title="Страница недоступна" description="Участник ещё не открыл публичную страницу или закрыл её." />
    );
  if (me.isError || profile.isError || !profile.data)
    return (
      <div role="alert">
        <PageMessage title="Не удалось загрузить страницу" description="Проверьте подключение и попробуйте ещё раз.">
          <Button
            className={secondaryButtonClassName}
            onPress={() => void (me.isError ? me.refetch() : profile.refetch())}
          >
            Повторить
          </Button>
        </PageMessage>
      </div>
    );

  const person = profile.data;
  const isOwner = viewerId === person.userId;
  const hasEvents = person.upcomingEvents.length > 0 || person.recentEvents.length > 0;

  return (
    <div className="flex w-full min-w-0 flex-col gap-6">
      <section className="sl-panel flex min-w-0 flex-col gap-6">
        <div className="flex min-w-0 flex-col items-start gap-5 tablet-md:flex-row tablet-md:items-center">
          <PublicPersonAvatar name={person.name} photoUrl={person.hasPhoto ? person.photoUrl : null} />
          <div className="flex min-w-0 flex-col gap-2">
            <h1 className="text-title font-semibold text-foreground wrap-anywhere">{person.name}</h1>
            <p className="text-base text-muted">
              Прошедших встреч на SportLink:{' '}
              <strong className="font-semibold text-foreground">{person.pastEventsCount}</strong>
            </p>
          </div>
        </div>
        {person.quote && (
          <blockquote className="text-subtitle font-medium text-foreground wrap-anywhere">«{person.quote}»</blockquote>
        )}
        {person.bio && (
          <p className="max-w-prose whitespace-pre-wrap text-body-large text-foreground wrap-anywhere">{person.bio}</p>
        )}
        <div className="flex min-w-0 flex-col gap-3 border-t border-separator pt-5">
          <h2 className="text-lg font-semibold text-foreground">Виды спорта</h2>
          {person.interests.length > 0 ? (
            <PublicInterests interests={person.interests} />
          ) : (
            <p className="text-base text-muted">Участник пока не указал виды спорта.</p>
          )}
        </div>
      </section>
      {person.upcomingEvents.length > 0 && <UpcomingEvents events={person.upcomingEvents} isOwner={isOwner} />}
      {person.recentEvents.length > 0 && <RecentEvents events={person.recentEvents} />}
      {!hasEvents && <NoPublicEvents />}
    </div>
  );
};
