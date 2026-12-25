'use client';

import { EVENT_FORMAT_LABELS, REGISTRATION_MODE_LABELS, SpecialGroupBadge } from '@/entities/event';
import { getEventSportName } from '@/entities/sport';
import { PublicPersonAvatar } from '@/features/public-profile/ui/PublicPersonAvatar';
import { UserLocationControl, useUserLocation } from '@/features/user-location';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import type { IMe } from '@/shared/api/auth/model/types';
import { getApiErrorMessage } from '@/shared/api/errors';
import { getPublicOrganizationsQueryOptions } from '@/shared/api/organizations/api/getPublicOrganizations';
import type { IProfile } from '@/shared/api/profile/model/types';
import { getFeaturedPeopleQueryOptions } from '@/shared/api/publicProfiles/api';
import type { IRecommendation } from '@/shared/api/recommendations/model/types';
import { cn } from '@/shared/lib/cn';
import {
  ERoutesEnum,
  getEventRoute,
  getOrganizationRoute,
  getPublicProfileRoute,
  getSportRoute,
} from '@/shared/lib/constants/routesEnum';
import { selectChoice } from '@/shared/lib/selection';
import { CardFacts, type ICardFact } from '@/shared/ui/CardFacts';
import { ChoiceChip } from '@/shared/ui/ChoiceChip';
import { EventTime } from '@/shared/ui/EventTime';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { ArrowRight, CircleExclamation, HeartFill } from '@gravity-ui/icons';
import { Button, Description, FieldError, Input, Label, TextField } from '@heroui/react';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import {
  describePreferredTime,
  FOR_YOU_MAX_AGE,
  FOR_YOU_MIN_AGE,
  formatDistanceKm,
  getRecommendationWarnings,
  parseForYouAge,
} from '../model/presentation';
import { getForYouEventsQueryOptions, getForYouProfileQueryOptions, type IForYouPreferences } from '../model/queries';
import styles from './ForYou.module.css';

/** Ссылка на квиз главной: гость рассказывает о себе там, а не на этой странице. */
const QUIZ_HREF = '/#first-visit';

interface IViewerProps {
  viewerId: number | null | undefined;
  isParticipant: boolean;
}

interface ISelectionProps extends IViewerProps {
  preferences: IForYouPreferences;
}

interface ISectionProps {
  id: string;
  title: string;
  description?: string;
  action?: ReactNode;
  /** Заголовок и пояснение зависят от ещё не пришедших данных: вместо них рисуем скелетон. */
  isHeadLoading?: boolean;
  children: ReactNode;
}

/** Блок страницы: заголовок второго уровня, короткое пояснение и переход ко всему разделу. */
const Section = ({ id, title, description, action, isHeadLoading = false, children }: ISectionProps) => (
  <section aria-labelledby={id} className={styles.section}>
    <div className={styles.sectionHead}>
      {isHeadLoading ? (
        <div className={styles.sectionTitle} role="status" aria-label="Загружаем заголовок блока">
          <h2 id={id} className="sr-only">
            {title}
          </h2>
          <Skeleton className="h-9 w-72 max-w-full rounded-(--sl-radius-control)" />
          {description && <Skeleton className="h-5 w-full max-w-xl rounded-(--sl-radius-control)" />}
        </div>
      ) : (
        <div className={styles.sectionTitle}>
          <h2 id={id}>{title}</h2>
          {description && <p>{description}</p>}
        </div>
      )}
      {action}
    </div>
    {children}
  </section>
);

interface ILoadingProps {
  label: string;
  count?: number;
  isCompact?: boolean;
}

/** Заглушки по размеру будущих карточек, чтобы блок не прыгал после загрузки. */
const Loading = ({ label, count = 3, isCompact = false }: ILoadingProps) => (
  <div className={isCompact ? styles.sportList : styles.grid} role="status" aria-label={label}>
    {Array.from({ length: count }, (_, index) => (
      <Skeleton key={index} className={isCompact ? styles.skeletonCompact : styles.skeleton} />
    ))}
    <span className="sr-only">{label}</span>
  </div>
);

interface ISectionErrorProps {
  title: string;
  error: unknown;
  onRetry: () => void;
}

/** Ошибка одного блока: остальные блоки страницы продолжают работать. */
const SectionError = ({ title, error, onRetry }: ISectionErrorProps) => (
  <div className={cn(styles.state, styles.stateError)} role="alert">
    <h3>
      <CircleExclamation aria-hidden="true" />
      {title}
    </h3>
    <p>{getApiErrorMessage(error)}</p>
    <div className={styles.actions}>
      <Button type="button" className={secondaryButtonClassName} onPress={onRetry}>
        Повторить
      </Button>
    </div>
  </div>
);

interface ISectionEmptyProps {
  title: string;
  text?: string;
  children?: ReactNode;
}

/** Пустой блок: что случилось и что можно сделать дальше. */
const SectionEmpty = ({ title, text, children }: ISectionEmptyProps) => (
  <div className={styles.state}>
    <h3>{title}</h3>
    {text && <p>{text}</p>}
    {children && <div className={styles.actions}>{children}</div>}
  </div>
);

const getParticipantsLabel = ({ participantsCount, maxParticipants }: IRecommendation['event']) =>
  maxParticipants === null ? `${participantsCount} · без ограничения` : `${participantsCount} из ${maxParticipants}`;

const getPlaceLabel = (event: IRecommendation['event']) =>
  event.locationType === 'online'
    ? ['Онлайн', event.onlinePlatform?.trim()].filter(Boolean).join(' · ')
    : event.location || 'Не указано';

interface IEventCardProps {
  item: IRecommendation;
  /** Расстояние показываем, только если место пользователя известно: иначе сервер считает от центра Москвы. */
  hasPoint: boolean;
}

/** Карточка встречи по общему образцу: вид спорта, название, подписанные сведения и причины подбора. */
const EventCard = ({ item, hasPoint }: IEventCardProps) => {
  const { event, reasons } = item;
  const warnings = getRecommendationWarnings(item.eligibilityWarnings);
  const reasonsId = `for-you-reasons-${event.id}`;
  const rows: ICardFact[] = [
    { label: 'Дата и время', value: <EventTime startsAt={event.startsAt} locationType={event.locationType} /> },
    { label: 'Место проведения', value: getPlaceLabel(event) },
    ...(hasPoint && event.locationType !== 'online' && typeof event.distanceKm === 'number'
      ? [{ label: 'Расстояние', value: formatDistanceKm(event.distanceKm) }]
      : []),
    { label: 'Формат', value: EVENT_FORMAT_LABELS[event.format] },
    { label: 'Способ записи', value: REGISTRATION_MODE_LABELS[event.registrationMode] },
    { label: 'Участники', value: getParticipantsLabel(event) },
  ];

  return (
    <article className={cn('sl-activity sl-event-card', styles.eventCard)}>
      <div className="sl-card__top">
        <p className="sl-activity__sport">{getEventSportName(event)}</p>
        <TransitionLink
          href={getEventRoute(event.id)}
          className={cn(primaryButtonClassName, 'sl-card__action', styles.cardAction)}
        >
          О встрече <ArrowRight width={18} height={18} className="shrink-0" aria-hidden="true" />
          <span className="sr-only">: {event.title}</span>
        </TransitionLink>
      </div>
      <h3>{event.title}</h3>
      <SpecialGroupBadge event={event} />
      <CardFacts rows={rows} />
      {reasons.length > 0 && (
        <div className={styles.reasons}>
          <p id={reasonsId} className={styles.reasonsTitle}>
            Почему в подборке
          </p>
          <ul className={styles.tags} aria-labelledby={reasonsId}>
            {reasons.slice(0, 3).map((reason, index) => (
              <li key={`${reason.code}-${index}`}>{reason.text}</li>
            ))}
          </ul>
        </div>
      )}
      {warnings.length > 0 && (
        <ul className={styles.warnings} aria-label="Обратите внимание">
          {warnings.map((warning) => (
            <li key={warning}>
              <CircleExclamation aria-hidden="true" />
              {warning}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
};

interface ISportsProps extends ISelectionProps {
  profile?: IProfile;
  profilePending: boolean;
  profileError: Error | null;
  onProfileRetry: () => void;
}

/** Виды спорта из подборки встреч, которых ещё нет в интересах участника. Часть блока встреч. */
const Sports = ({
  viewerId,
  isParticipant,
  preferences,
  profile,
  profilePending,
  profileError,
  onProfileRetry,
}: ISportsProps) => {
  const { point } = useUserLocation();
  const options = getForYouEventsQueryOptions(
    { limit: 24, ...preferences, ...(point ? { lat: point.lat, lng: point.lng } : {}) },
    viewerId,
    isParticipant,
  );
  const events = useQuery({
    ...options,
    enabled: options.enabled && (!isParticipant || !!profile),
  });
  const interestIds = new Set(profile?.interests.map(({ sport }) => sport.id));
  const seen = new Set<number>();
  const items = (events.data ?? [])
    .filter(({ event }) => {
      if (!event.sport || seen.has(event.sport.id) || interestIds.has(event.sport.id)) return false;
      seen.add(event.sport.id);
      return true;
    })
    .slice(0, 4);
  const hasInterests = isParticipant && (profile?.interests.length ?? 0) > 0;
  // Заголовок зависит от интересов участника: пока неизвестны аккаунт или профиль, показываем скелетон
  const isHeadLoading = viewerId === undefined || profilePending;

  return (
    <section aria-labelledby="for-you-sports" className={styles.subsection}>
      {isHeadLoading ? (
        <div className={styles.sectionTitle} role="status" aria-label="Загружаем заголовок блока">
          <h3 id="for-you-sports" className="sr-only">
            Виды спорта в подборке
          </h3>
          <Skeleton className="h-8 w-64 max-w-full rounded-(--sl-radius-control)" />
          <Skeleton className="h-5 w-full max-w-xl rounded-(--sl-radius-control)" />
        </div>
      ) : (
        <div className={styles.sectionTitle}>
          <h3 id="for-you-sports">{hasInterests ? 'Попробуйте новый вид спорта' : 'Виды спорта в подборке'}</h3>
          <p>
            {hasInterests
              ? 'Из встреч на ближайшие 30 дней — виды спорта, которых пока нет в ваших интересах.'
              : 'Из встреч на ближайшие 30 дней. Откройте вид спорта или сразу встречу.'}
          </p>
        </div>
      )}
      {isParticipant && profileError ? (
        <SectionError title="Не удалось загрузить ваш профиль" error={profileError} onRetry={onProfileRetry} />
      ) : profilePending || events.isPending ? (
        <Loading label="Загружаем виды спорта из подборки" count={4} isCompact />
      ) : events.isError ? (
        <SectionError
          title="Не удалось загрузить виды спорта"
          error={events.error}
          onRetry={() => void events.refetch()}
        />
      ) : items.length === 0 ? (
        <SectionEmpty
          title="Новых видов спорта в подборке пока нет"
          text="Загляните в справочник видов спорта — там есть все, по которым проходят встречи."
        >
          <TransitionLink href={ERoutesEnum.Sports} className={secondaryButtonClassName}>
            Все виды спорта
          </TransitionLink>
        </SectionEmpty>
      ) : (
        <ul className={styles.sportList}>
          {items.map(({ event }) => (
            <li key={event.sport.id} className={styles.sportItem}>
              <TransitionLink href={getSportRoute(event.sport.id)} className={styles.sportName}>
                {event.sport.name}
              </TransitionLink>
              <TransitionLink href={getEventRoute(event.id)} className={styles.sportEvent}>
                Встреча: {event.title}
              </TransitionLink>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

interface IEventsProps extends ISportsProps {
  onAllowWiderRadius: () => void;
}

/** Главный блок страницы — подборка встреч и новые виды спорта из неё. */
const Events = ({ onAllowWiderRadius, ...props }: IEventsProps) => {
  const { viewerId, isParticipant, preferences } = props;
  const { point } = useUserLocation();
  const missingStrictPoint = preferences.radiusMode === 'strict' && !point;
  const query = { limit: 6, ...preferences, ...(point ? { lat: point.lat, lng: point.lng } : {}) };
  const options = getForYouEventsQueryOptions(query, viewerId, isParticipant);
  const events = useQuery({ ...options, enabled: options.enabled && !missingStrictPoint });

  return (
    <Section
      id="for-you-events"
      isHeadLoading={viewerId === undefined}
      title={viewerId === undefined ? 'Подборка встреч' : isParticipant ? 'Встречи для вас' : 'Встречи для начала'}
      description={
        isParticipant
          ? 'Встречи на ближайшие 30 дней, подобранные по вашему профилю. На карточке — почему встреча в подборке.'
          : 'Открытые встречи на ближайшие 30 дней, с которых удобно начать. Подборка общая, без учёта профиля.'
      }
      action={
        <TransitionLink href={ERoutesEnum.Events} className={secondaryButtonClassName}>
          Все встречи
        </TransitionLink>
      }
    >
      {missingStrictPoint ? (
        <SectionEmpty
          title="Не знаем, от какого места считать радиус"
          text="Вы выбрали встречи только в вашем радиусе. Укажите место в настройках подбора выше или ищите без этого ограничения."
        >
          <Button type="button" className={secondaryButtonClassName} onPress={onAllowWiderRadius}>
            Искать без ограничения
          </Button>
        </SectionEmpty>
      ) : events.isPending ? (
        <Loading label="Подбираем встречи" />
      ) : events.isError ? (
        <SectionError title="Не удалось подобрать встречи" error={events.error} onRetry={() => void events.refetch()} />
      ) : events.data.length === 0 ? (
        <SectionEmpty
          title="Пока нет подходящих встреч"
          text={
            isParticipant
              ? 'Попробуйте добавить виды спорта или увеличить радиус поиска. Все открытые встречи — в календаре.'
              : 'Все открытые встречи — в календаре.'
          }
        >
          {isParticipant && (
            <TransitionLink href={ERoutesEnum.Profile} className={primaryButtonClassName}>
              Изменить настройки подбора
            </TransitionLink>
          )}
          <TransitionLink href={ERoutesEnum.Events} className={secondaryButtonClassName}>
            Смотреть все встречи
          </TransitionLink>
        </SectionEmpty>
      ) : (
        <ul className={styles.grid}>
          {events.data.map((item) => (
            <li key={item.event.id}>
              <EventCard item={item} hasPoint={!!point} />
            </li>
          ))}
        </ul>
      )}
      {!missingStrictPoint && <Sports {...props} />}
    </Section>
  );
};

/** «Знакомьтесь»: только настоящие публичные профили, одобренные для показа в сообществе. */
const People = ({ viewerId, isParticipant }: IViewerProps) => {
  const people = useQuery(getFeaturedPeopleQueryOptions(viewerId));

  return (
    <Section
      id="for-you-people"
      title="Знакомьтесь"
      description="Участники SportLink, которые открыли свой профиль и рассказали о себе."
    >
      {people.isPending ? (
        <Loading label="Загружаем участников" />
      ) : people.isError ? (
        <SectionError
          title="Не удалось загрузить участников"
          error={people.error}
          onRetry={() => void people.refetch()}
        />
      ) : people.data.items.length === 0 ? (
        <SectionEmpty
          title="Пока никто не рассказал о себе"
          text={
            isParticipant
              ? 'Вы можете стать первым: откройте публичный профиль в настройках.'
              : 'Скоро здесь появятся участники, которые захотят рассказать о себе.'
          }
        >
          {isParticipant && (
            <TransitionLink href={`${ERoutesEnum.Profile}?tab=public`} className={secondaryButtonClassName}>
              Рассказать о себе
            </TransitionLink>
          )}
        </SectionEmpty>
      ) : (
        <ul className={styles.grid}>
          {people.data.items.map((person) => {
            const reasonsId = `for-you-person-reasons-${person.userId}`;
            return (
              <li key={person.userId}>
                <article className={styles.card}>
                  <div className={styles.cardHead}>
                    <PublicPersonAvatar
                      name={person.name}
                      photoUrl={person.hasPhoto ? person.photoUrl : null}
                      className={styles.avatar}
                    />
                    <div className={styles.cardHeadText}>
                      <h3>{person.name}</h3>
                      <p className={styles.meta}>Прошедших встреч: {person.pastEventsCount}</p>
                    </div>
                  </div>
                  {(person.quote || person.bio) && (
                    <p className={styles.text}>{person.quote ? `«${person.quote}»` : person.bio}</p>
                  )}
                  {person.interests.length > 0 && (
                    <ul className={styles.tags} aria-label="Спортивные интересы">
                      {person.interests.map(({ sport }) => (
                        <li key={sport.id}>{sport.name}</li>
                      ))}
                    </ul>
                  )}
                  {person.reasons.length > 0 && (
                    <div className={styles.reasons}>
                      <p id={reasonsId} className={styles.reasonsTitle}>
                        Почему здесь
                      </p>
                      <ul className={styles.tags} aria-labelledby={reasonsId}>
                        {person.reasons.map((reason, index) => (
                          <li key={`${reason.code}-${index}`}>{reason.text}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <TransitionLink
                    href={getPublicProfileRoute(person.userId)}
                    className={cn(secondaryButtonClassName, styles.cardAction)}
                  >
                    Открыть профиль<span className="sr-only">: {person.name}</span>
                  </TransitionLink>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
};

const ALL_SPORTS = 'all' as const;

const getMonogram = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

/** Одобренные организации; участник может сузить список до своих видов спорта. */
const Organizations = ({
  interests,
  isInterestsLoading,
}: {
  interests: IProfile['interests'];
  isInterestsLoading: boolean;
}) => {
  const [selectedSportId, setSelectedSportId] = useState<number | undefined>();
  const sportId = interests.some(({ sport }) => sport.id === selectedSportId) ? selectedSportId : undefined;
  const organizations = useQuery(
    getPublicOrganizationsQueryOptions({ page: 1, limit: 3, ...(sportId ? { sportId } : {}) }),
  );
  const selected = sportId ?? ALL_SPORTS;
  const selectSport = (value: number | typeof ALL_SPORTS, isSelected: boolean) => {
    const [next] = selectChoice([selected], value, isSelected, { mode: 'single', isRequired: true });
    setSelectedSportId(next === ALL_SPORTS || next === undefined ? undefined : next);
  };

  return (
    <Section
      id="for-you-organizations"
      title="Организации"
      description="Организации, которые проводят встречи в SportLink. Откройте страницу, чтобы узнать о них и их встречах."
      action={
        <TransitionLink href={ERoutesEnum.Organizations} className={secondaryButtonClassName}>
          Все организации
        </TransitionLink>
      }
    >
      {isInterestsLoading ? (
        <div className={styles.field} role="status" aria-label="Загружаем ваши виды спорта">
          <Skeleton className="h-5 w-44 rounded-(--sl-radius-control)" />
          <Skeleton inline count={3} containerClassName={styles.chips} className="h-12 w-36 flex-none rounded-full" />
        </div>
      ) : (
        interests.length > 0 && (
          <div className={styles.field}>
            <p id="for-you-organizations-filter" className={styles.fieldLabel}>
              По вашим видам спорта
            </p>
            <div role="group" aria-labelledby="for-you-organizations-filter" className={styles.chips}>
              <ChoiceChip
                label="Все виды спорта"
                isSelected={selected === ALL_SPORTS}
                onChange={(isSelected) => selectSport(ALL_SPORTS, isSelected)}
              />
              {interests.map(({ sport }) => (
                <ChoiceChip
                  key={sport.id}
                  label={sport.name}
                  isSelected={selected === sport.id}
                  onChange={(isSelected) => selectSport(sport.id, isSelected)}
                />
              ))}
            </div>
          </div>
        )
      )}
      {organizations.isPending ? (
        <Loading label="Загружаем организации" />
      ) : organizations.isError ? (
        <SectionError
          title="Не удалось загрузить организации"
          error={organizations.error}
          onRetry={() => void organizations.refetch()}
        />
      ) : organizations.data.items.length === 0 ? (
        <SectionEmpty
          title={sportId ? 'По этому виду спорта организаций пока нет' : 'Организаций пока нет'}
          text={sportId ? 'Посмотрите организации по всем видам спорта.' : undefined}
        >
          {sportId ? (
            <Button type="button" className={secondaryButtonClassName} onPress={() => setSelectedSportId(undefined)}>
              Показать все виды спорта
            </Button>
          ) : (
            <TransitionLink href={ERoutesEnum.Events} className={secondaryButtonClassName}>
              Смотреть все встречи
            </TransitionLink>
          )}
        </SectionEmpty>
      ) : (
        <ul className={styles.grid}>
          {organizations.data.items.map((organization) => (
            <li key={organization.id}>
              <article className={styles.card}>
                <div className={styles.cardHead}>
                  <span className={styles.orgMark} aria-hidden="true">
                    {getMonogram(organization.name)}
                  </span>
                  <div className={styles.cardHeadText}>
                    <h3>{organization.name}</h3>
                    {organization.city && <p className={styles.meta}>{organization.city}</p>}
                  </div>
                </div>
                {organization.description && <p className={styles.text}>{organization.description}</p>}
                {organization.sports.length > 0 && (
                  <ul className={styles.tags} aria-label="Виды спорта">
                    {organization.sports.map((sport) => (
                      <li key={sport.id}>{sport.name}</li>
                    ))}
                  </ul>
                )}
                <TransitionLink
                  href={getOrganizationRoute(organization.id)}
                  className={cn(secondaryButtonClassName, styles.cardAction)}
                >
                  Об организации<span className="sr-only">: {organization.name}</span>
                </TransitionLink>
              </article>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
};

interface IPreferencesProps {
  me: UseQueryResult<IMe | null, Error>;
  profile: UseQueryResult<IProfile, Error>;
  isParticipant: boolean;
  preferences: IForYouPreferences;
  ageDraft: string;
  onAgeDraftChange: (value: string) => void;
  radiusModeDraft: IForYouPreferences['radiusMode'];
  onRadiusModeDraftChange: (value: IForYouPreferences['radiusMode']) => void;
  onApply: (preferences: IForYouPreferences) => void;
}

/** Что учитывает подборка: данные профиля и временные возраст и радиус, которые не сохраняются в профиль. */
const Preferences = ({
  me,
  profile,
  isParticipant,
  preferences,
  ageDraft,
  onAgeDraftChange,
  radiusModeDraft,
  onRadiusModeDraftChange,
  onApply,
}: IPreferencesProps) => {
  const { point } = useUserLocation();
  const [isAgeErrorShown, setIsAgeErrorShown] = useState(false);
  const interests = profile.data?.interests ?? [];
  const missingRadius =
    !profile.data || profile.data.missingSteps.includes('radius') || profile.data.searchRadiusKm <= 0;
  const isStrictUnavailable = !point || missingRadius;
  const ageDraftState = parseForYouAge(ageDraft);

  if (me.isPending || (isParticipant && profile.isPending)) {
    return (
      <section aria-label="Настройки подбора" className={styles.panel}>
        <div role="status" aria-label="Загружаем ваши настройки подбора">
          <Skeleton className="h-72 rounded-(--sl-radius-inner)" />
        </div>
      </section>
    );
  }

  if (me.isError) {
    return (
      <section aria-label="Настройки подбора">
        <SectionError title="Не удалось загрузить ваш аккаунт" error={me.error} onRetry={() => void me.refetch()} />
      </section>
    );
  }

  if (isParticipant && profile.isError) {
    return (
      <section aria-label="Настройки подбора">
        <SectionError
          title="Не удалось загрузить ваш профиль"
          error={profile.error}
          onRetry={() => void profile.refetch()}
        />
      </section>
    );
  }

  if (!isParticipant || !profile.data) {
    return (
      <section aria-labelledby="for-you-settings" className={cn(styles.panel, styles.invite)}>
        <div className={styles.sectionTitle}>
          <h2 id="for-you-settings">{me.data ? 'Открытая подборка' : 'Хотите подборку под себя?'}</h2>
          <p>
            {me.data
              ? 'Персональная подборка доступна участникам. Ниже — открытые встречи, участники и организации SportLink.'
              : 'Пройдите короткий квиз на главной — он подберёт встречи по вашим интересам ещё до регистрации. Ниже — открытые встречи для всех.'}
          </p>
        </div>
        {!me.data && (
          <TransitionLink href={QUIZ_HREF} className={primaryButtonClassName}>
            Пройти квиз
          </TransitionLink>
        )}
      </section>
    );
  }

  const preferredTime = describePreferredTime(profile.data.preferredTimeRanges);
  const radiusKm = profile.data.searchRadiusKm;

  return (
    <section aria-labelledby="for-you-settings" className={cn(styles.panel, styles.settings)}>
      <div className={styles.summary}>
        <div className={styles.sectionTitle}>
          <h2 id="for-you-settings">Что учитываем</h2>
          <p>Данные из вашего профиля. Изменить их можно в профиле.</p>
        </div>
        <CardFacts
          rows={[
            {
              label: 'Виды спорта',
              value: interests.length ? interests.map(({ sport }) => sport.name).join(', ') : 'Пока не выбраны',
            },
            { label: 'Радиус поиска', value: missingRadius ? 'Пока не указан' : `${radiusKm} км` },
            { label: 'Удобное время', value: preferredTime ?? 'Пока не указано' },
          ]}
        />
        {interests.length === 0 && (
          <p className={styles.hint}>Добавьте виды спорта в профиле — тогда подборка будет точнее.</p>
        )}
        <TransitionLink href={ERoutesEnum.Profile} className={secondaryButtonClassName}>
          Изменить настройки подбора
        </TransitionLink>
      </div>

      <form
        className={styles.form}
        aria-labelledby="for-you-refine"
        onSubmit={(event) => {
          event.preventDefault();
          if (!ageDraftState.isValid) {
            setIsAgeErrorShown(true);
            return;
          }
          if (radiusModeDraft === 'strict' && isStrictUnavailable) return;
          onApply({
            radiusMode: radiusModeDraft,
            ...(ageDraftState.age === undefined ? {} : { age: ageDraftState.age }),
          });
        }}
      >
        <h3 id="for-you-refine" className={styles.formTitle}>
          Уточнить для этой подборки
        </h3>

        <TextField
          className={cn(styles.field, styles.ageField)}
          value={ageDraft}
          onChange={(value) => {
            onAgeDraftChange(value);
            setIsAgeErrorShown(false);
          }}
          isInvalid={isAgeErrorShown && !ageDraftState.isValid}
        >
          <Label className={styles.fieldLabel}>Ваш возраст (необязательно)</Label>
          <Input type="number" min={FOR_YOU_MIN_AGE} max={FOR_YOU_MAX_AGE} step={1} inputMode="numeric" />
          <Description className={styles.hint}>
            Чтобы не предлагать встречи с неподходящими возрастными ограничениями. В профиль не сохраняется.
          </Description>
          <FieldError className={styles.fieldError}>
            Укажите целое число от {FOR_YOU_MIN_AGE} до {FOR_YOU_MAX_AGE}.
          </FieldError>
        </TextField>

        <div className={styles.field}>
          <p id="for-you-radius-label" className={styles.fieldLabel}>
            Как учитывать расстояние
          </p>
          <div
            role="group"
            aria-labelledby="for-you-radius-label"
            aria-describedby="for-you-radius-hint"
            className={styles.chips}
          >
            <ChoiceChip
              label="Ближе — лучше"
              description="дальние встречи тоже покажем"
              isSelected={radiusModeDraft === 'preferred'}
              onChange={(isSelected) =>
                onRadiusModeDraftChange(
                  selectChoice([radiusModeDraft], 'preferred', isSelected, { mode: 'single', isRequired: true })[0] ??
                    'preferred',
                )
              }
            />
            <ChoiceChip
              label={missingRadius ? 'Только в моём радиусе' : `Только в радиусе ${radiusKm} км`}
              isSelected={radiusModeDraft === 'strict'}
              isDisabled={isStrictUnavailable}
              onChange={(isSelected) =>
                onRadiusModeDraftChange(
                  selectChoice([radiusModeDraft], 'strict', isSelected, { mode: 'single', isRequired: true })[0] ??
                    'preferred',
                )
              }
            />
          </div>
          <p id="for-you-radius-hint" className={styles.hint}>
            {missingRadius
              ? 'Чтобы искать только рядом, сначала задайте радиус поиска в профиле.'
              : point
                ? 'По умолчанию встречи дальше вашего радиуса тоже могут попасть в подборку.'
                : 'Чтобы искать только рядом, укажите, откуда считать расстояние.'}
          </p>
        </div>

        <div className={styles.field}>
          <p className={styles.fieldLabel}>Откуда считать расстояние</p>
          <UserLocationControl />
        </div>

        <div className={styles.formFooter}>
          <Button
            type="submit"
            className={primaryButtonClassName}
            isDisabled={radiusModeDraft === 'strict' && isStrictUnavailable}
          >
            Обновить подборку
          </Button>
          <p className={styles.hint} role="status">
            {preferences.age ? `Возраст для подбора: ${preferences.age}. ` : 'Возраст не учитываем. '}
            {preferences.radiusMode === 'strict'
              ? 'Показываем встречи только в вашем радиусе.'
              : 'Расстояние — пожелание, а не ограничение.'}
          </p>
        </div>
      </form>
    </section>
  );
};

const ForYouContent = ({ me }: { me: UseQueryResult<IMe | null, Error> }) => {
  const [preferences, setPreferences] = useState<IForYouPreferences>({ radiusMode: 'preferred' });
  const [ageDraft, setAgeDraft] = useState('');
  const [radiusModeDraft, setRadiusModeDraft] = useState<IForYouPreferences['radiusMode']>('preferred');
  const viewerId = me.isPending || me.isError ? undefined : (me.data?.id ?? null);
  const isParticipant = me.data?.role === 'user';
  const profile = useQuery(getForYouProfileQueryOptions(viewerId, isParticipant));
  const isProfilePending = isParticipant && profile.isPending;
  const interests = profile.data?.interests ?? [];

  /** Снимает ограничение по радиусу, если место поиска неизвестно; возраст остаётся. */
  const allowWiderRadius = () => {
    setRadiusModeDraft('preferred');
    setPreferences(({ age }) => ({ radiusMode: 'preferred', ...(age === undefined ? {} : { age }) }));
  };

  return (
    <main className={cn('sl-page', styles.page)}>
      <header className={styles.intro}>
        <h1 className={styles.title}>
          <HeartFill className={styles.heart} aria-hidden="true" />
          Для вас
        </h1>
        {me.isPending ? (
          <div role="status" aria-label="Загружаем описание страницы">
            <Skeleton className="h-6 w-full max-w-xl rounded-(--sl-radius-control)" />
          </div>
        ) : (
          <p className={styles.lead}>
            {isParticipant
              ? 'Встречи по вашему профилю, участники и организации SportLink.'
              : 'Открытые встречи, участники и организации SportLink.'}
          </p>
        )}
      </header>

      <Preferences
        me={me}
        profile={profile}
        isParticipant={isParticipant}
        preferences={preferences}
        ageDraft={ageDraft}
        onAgeDraftChange={setAgeDraft}
        radiusModeDraft={radiusModeDraft}
        onRadiusModeDraftChange={setRadiusModeDraft}
        onApply={setPreferences}
      />

      {me.isError ? (
        <p className={styles.hint}>Встречи и участники появятся, когда аккаунт загрузится. Нажмите «Повторить» выше.</p>
      ) : (
        <>
          <Events
            viewerId={viewerId}
            isParticipant={isParticipant}
            preferences={preferences}
            profile={profile.data}
            profilePending={isProfilePending}
            profileError={profile.error}
            onProfileRetry={() => void profile.refetch()}
            onAllowWiderRadius={allowWiderRadius}
          />
          <People viewerId={viewerId} isParticipant={isParticipant} />
        </>
      )}
      <Organizations
        key={viewerId ?? 'guest'}
        interests={interests}
        isInterestsLoading={me.isPending || isProfilePending}
      />
    </main>
  );
};

/** Собирает независимые блоки «Для вас» и сбрасывает временные возраст и радиус при смене аккаунта. */
export const ForYouPageContent = () => {
  const me = useQuery(getMeQueryOptions());
  const viewerKey = me.isPending || me.isError ? 'loading' : (me.data?.id ?? 'guest');
  return <ForYouContent key={viewerKey} me={me} />;
};
