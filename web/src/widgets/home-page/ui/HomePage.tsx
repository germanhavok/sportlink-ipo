'use client';

import { SpecialGroupBadge } from '@/entities/event';
import { CreateEventLink } from '@/features/account-menu/ui/CreateEventLink';
import { FirstVisitQuiz } from '@/features/first-visit-quiz';
import { getApiErrorMessage, shouldRetryRequest } from '@/shared/api/errors';
import { getEventsQueryOptions } from '@/shared/api/events/api/getEvents';
import { getSportsQueryOptions } from '@/shared/api/sports/api/getSports';
import { cn } from '@/shared/lib/cn';
import { ERoutesEnum, getPublicEventRoute } from '@/shared/lib/constants/routesEnum';
import { CardFacts } from '@/shared/ui/CardFacts';
import { EventTime } from '@/shared/ui/EventTime';
import { Skeleton } from '@/shared/ui/Skeleton';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { ArrowRight } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import {
  HOME_EVENTS_LIMIT,
  HOME_SPORTS_LIMIT,
  resolveHomeEvents,
  resolveHomeSports,
  type IHomeEvent,
} from '../model/homeData';
import { CommunitySpotlight } from './CommunitySpotlight';
import { HomeHero } from './HomeHero';
import styles from './HomePage.module.css';
import sportsStyles from './Sports.module.css';
import { SuccessStories } from './SuccessStories';

interface ISectionHeadProps {
  id: string;
  title: string;
  href: string;
  linkLabel: string;
}

/** Рендерит заголовок блока и переход к полному списку. */
const SectionHead = ({ id, title, href, linkLabel }: ISectionHeadProps) => (
  <div className="sl-section-head">
    <h2 id={id}>{title}</h2>
    <TransitionLink href={href} className="hover:underline">
      {linkLabel} <ArrowRight width={18} height={18} className="shrink-0" aria-hidden="true" />
    </TransitionLink>
  </div>
);

/** Рендерит ближайшую встречу с условиями участия и переходом к её данным. */
const EventCard = ({ event }: { event: IHomeEvent }) => (
  <article className="sl-activity sl-event-card">
    <div className="sl-card__top">
      <p className="sl-activity__sport">{event.sportName}</p>
      <TransitionLink href={getPublicEventRoute(event.id)} className={cn(primaryButtonClassName, 'sl-card__action')}>
        О встрече <ArrowRight width={18} height={18} className="shrink-0" aria-hidden="true" />
        <span className="sr-only">: {event.title}</span>
      </TransitionLink>
    </div>
    <h3>{event.title}</h3>
    <SpecialGroupBadge event={event} />
    <CardFacts
      rows={[
        { label: 'Дата и время', value: <EventTime startsAt={event.startsAt} locationType={event.locationType} /> },
        { label: 'Место проведения', value: event.location },
        { label: 'Формат', value: event.formatLabel },
        { label: 'Способ записи', value: event.registrationLabel },
        { label: 'Участники', value: event.participantsLabel },
      ]}
    />
  </article>
);

/**
 * Главная: плитка квиза и знакомств, панели «Хочу участвовать» / «Хочу организовать», ближайшие встречи,
 * виды спорта и истории участников — всё на реальных данных API. Персональное превью «Для вас»
 * показывает сама панель квиза, поэтому отдельного блока рекомендаций здесь нет.
 */
export const HomePage = () => {
  const events = useQuery({
    ...getEventsQueryOptions({ scope: 'upcoming', sort: 'startsAt', page: 1, limit: HOME_EVENTS_LIMIT }),
    retry: shouldRetryRequest,
  });
  const sports = useQuery(getSportsQueryOptions());

  const homeEvents = resolveHomeEvents(events.data?.items);
  const homeSports = resolveHomeSports(sports.data);

  return (
    <main className="sl-page">
      <h1 className="sr-only">SportLink — найдите компанию для спорта</h1>
      <section id="first-visit" className="sl-discovery" aria-label="Знакомство со SportLink">
        <FirstVisitQuiz className="sl-discovery__quiz" />
        <CommunitySpotlight />
      </section>

      <div className="sl-home-paths">
        <HomeHero />
      </div>

      <section className="sl-section" aria-labelledby="home-events-heading">
        <SectionHead
          id="home-events-heading"
          title="Посетите ближайшие встречи"
          href={ERoutesEnum.Events}
          linkLabel="Все встречи"
        />
        {events.isPending ? (
          <div className={styles.events} role="status" aria-label="Загружаем ближайшие встречи">
            {Array.from({ length: HOME_EVENTS_LIMIT }, (_, index) => (
              <Skeleton key={index} loading containerClassName="w-full" className={styles.eventSkeleton} />
            ))}
          </div>
        ) : events.isError && !events.data ? (
          <div role="alert" className={styles.state}>
            <h3 className={styles.stateTitle}>Не удалось загрузить встречи</h3>
            <p className={styles.stateText}>{getApiErrorMessage(events.error)}</p>
            <Button className={secondaryButtonClassName} onPress={() => void events.refetch()}>
              Повторить
            </Button>
          </div>
        ) : homeEvents.length === 0 ? (
          <div className={cn(styles.state, styles.stateEmpty)}>
            <h3 className={styles.stateTitle}>Ближайших встреч пока нет</h3>
            <p className={styles.stateText}>Соберите людей на бесплатную спортивную встречу.</p>
            <CreateEventLink />
          </div>
        ) : (
          <div className={styles.events}>
            {homeEvents.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        )}
      </section>

      <section className="sl-section" aria-labelledby="home-sports-heading">
        <SectionHead
          id="home-sports-heading"
          title="Попробуйте новый спорт"
          href={ERoutesEnum.Sports}
          linkLabel="Все виды спорта"
        />
        {sports.isPending ? (
          <ul className={sportsStyles.grid} role="status" aria-label="Загружаем виды спорта">
            {Array.from({ length: HOME_SPORTS_LIMIT }, (_, index) => (
              <li key={index}>
                <Skeleton loading containerClassName="w-full" className={sportsStyles.skeleton} />
              </li>
            ))}
          </ul>
        ) : sports.isError && !sports.data ? (
          <div role="alert" className={styles.state}>
            <p className={styles.stateText}>Не удалось загрузить виды спорта: {getApiErrorMessage(sports.error)}</p>
            <Button className={secondaryButtonClassName} onPress={() => void sports.refetch()}>
              Повторить
            </Button>
          </div>
        ) : homeSports.length === 0 ? (
          <p className={sportsStyles.state}>
            Виды спорта пока не добавлены. Посмотрите{' '}
            <TransitionLink href={ERoutesEnum.Events} className="text-accent underline">
              встречи
            </TransitionLink>
            .
          </p>
        ) : (
          <ul className={sportsStyles.grid}>
            {homeSports.map((sport) => (
              <li key={sport.id}>
                <TransitionLink
                  href={`${ERoutesEnum.Events}?range=all&view=list&sportId=${sport.id}`}
                  className={sportsStyles.card}
                >
                  <strong className={sportsStyles.name}>{sport.name}</strong>
                  <svg className={sportsStyles.motif} viewBox="0 0 240 240" fill="none" aria-hidden="true">
                    {sport.motif === 'ball' ? (
                      <g stroke="currentColor" strokeWidth="5" strokeLinecap="round">
                        <circle cx="120" cy="120" r="90" fill="currentColor" fillOpacity=".2" />
                        <path d="M48 66c32 0 59 13 73 44M39 139c26-30 59-40 82-29M163 41c-28 22-42 44-42 69M197 75c-10 34-36 55-76 35M193 174c-34 0-59-18-72-64M92 206c22-29 32-60 29-96" />
                        <path
                          d="M58 54c32-1 66 8 87 30M31 115c20-21 49-36 80-36M142 32c-22 20-36 43-39 66M208 103c-21 24-49 36-78 28M173 193c-30-8-52-26-62-55M68 193c21-19 32-44 33-69"
                          strokeWidth="2"
                        />
                      </g>
                    ) : sport.motif === 'running' ? (
                      <g stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
                        <path
                          d="m66 64 38 10 8 43 24 13 28-4 22 28 27 13c10 4 16 15 13 27H34c-9 0-13-8-9-16l17-29 9-47Z"
                          fill="currentColor"
                          fillOpacity=".25"
                        />
                        <path d="M28 179h192M61 102l37 14-10 30 33 16h60M110 123l-13 10m29-4-13 12m29-13-13 13M42 82H14m24 24H4m23 24H9" />
                        <path d="m69 70 1 26 30 11M66 154l-8 25" />
                      </g>
                    ) : sport.motif === 'chess' ? (
                      <g stroke="currentColor" strokeWidth="5" strokeLinejoin="round">
                        <path
                          d="M57 195c0-51 40-53 56-91l-32 17-30-16 34-52 18 7 19-28 10 33c47 11 56 48 43 82l-16 48Z"
                          fill="currentColor"
                          fillOpacity=".28"
                        />
                        <path d="M57 195h102l15 21H42Zm63-111c28 8 33 34 14 66" />
                        <circle cx="95" cy="81" r="4" fill="currentColor" stroke="none" />
                      </g>
                    ) : sport.motif === 'badminton' ? (
                      <g stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
                        <ellipse
                          cx="144"
                          cy="83"
                          rx="51"
                          ry="65"
                          transform="rotate(30 144 83)"
                          fill="currentColor"
                          fillOpacity=".2"
                        />
                        <path
                          d="m112 139-36 62m8-7-16 28-13-8 16-28M115 36l67 39M104 58l78 45M97 81l73 42M101 107l48-83M115 125l54-94M134 136l50-87"
                          strokeWidth="3"
                        />
                        <path
                          d="m35 75 40-20-7 43-20-4Zm0 0 33 23M43 71l19 25m-27-21 10 32c4 11 18 9 22-1l1-8"
                          fill="currentColor"
                          fillOpacity=".15"
                        />
                      </g>
                    ) : (
                      <g stroke="currentColor" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="153" cy="48" r="18" fill="currentColor" stroke="none" />
                        <path d="m91 204 22-55 26-35-18-31-36 28m38-27 30 24 35-10m-49 16 21 40-17 51M40 155h30m-17 22h17" />
                      </g>
                    )}
                  </svg>
                  <span className={sportsStyles.actionLabel}>Найти встречу</span>
                  <span className={sportsStyles.action} aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path d="M5 12h14m-6-6 6 6-6 6" />
                    </svg>
                  </span>
                </TransitionLink>
              </li>
            ))}
          </ul>
        )}
      </section>

      <SuccessStories />
    </main>
  );
};
