'use client';

import { EventTime } from '@/shared/ui/EventTime';

import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { eventKeys, getOwnEvents } from '@/shared/api/myEvents';
import { getMyParticipationsQueryOptions } from '@/shared/api/participations/api/getMyParticipations';
import type { IProfile } from '@/shared/api/profile/model/types';
import { cn } from '@/shared/lib/cn';
import { ERoutesEnum, getPublicEventRoute } from '@/shared/lib/constants/routesEnum';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { ArrowRight } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';

import { ProfileSchedule } from './ProfileSchedule';

interface IProfileOverviewProps {
  profile: IProfile;
}

/** Скелетон числа в блоке «Ваш ритм»: высота — в em от размера цифры, чтобы не было скачка при замене. */
const StatSkeleton = () => (
  <>
    <span className="sr-only">Загружаем…</span>
    <Skeleton className="h-[1.1em] rounded-xl bg-(--sl-on-brand)/25" containerClassName="w-16 max-w-full" />
  </>
);

/** Показывает обзор профиля с личным расписанием, счётчиками и ближайшим подтверждённым участием из API. Не заменяет ошибки нулевыми значениями. */
export const ProfileOverview = ({ profile }: IProfileOverviewProps) => {
  const { data: me, isPending: isMePending } = useQuery(getMeQueryOptions());
  const userId = me?.role === 'user' ? me.id : undefined;
  const participations = useQuery(
    getMyParticipationsQueryOptions({ scope: 'upcoming', status: 'confirmed', page: 1, limit: 1 }, userId),
  );
  const ownEvents = useQuery({
    queryKey: [...eventKeys.list({ page: 1, limit: 1 }), userId ?? null],
    queryFn: ({ signal }) => getOwnEvents({ page: 1, limit: 1 }, signal),
    enabled: userId !== undefined,
  });
  const nextEvent = participations.data?.items[0]?.event;
  const statisticsUnavailable = participations.isError || ownEvents.isError;
  // Запросы выключены, пока неизвестен пользователь: скелетон только пока данные реально ждём, а не у гостя без роли user.
  const participationsLoading = isMePending || participations.isLoading;
  const ownEventsLoading = isMePending || ownEvents.isLoading;

  return (
    <div className="sl-profile-grid">
      <section className="sl-panel sl-profile-wide flex min-w-0 flex-col items-start gap-4">
        <h2 className="text-lg font-semibold">Мои посты</h2>
        <p className="text-body-large">
          {profile.isPublic
            ? 'Поделитесь новостями и фото на своей публичной странице.'
            : 'Чтобы писать посты, включите публичную страницу в настройках. Имя, посты и фото будут видны всем.'}
        </p>
        <TransitionLink
          href={profile.isPublic && me ? `/people/${me.id}` : `${ERoutesEnum.Profile}?tab=settings`}
          className={cn(primaryButtonClassName, 'h-auto max-w-full whitespace-normal text-center')}
        >
          {profile.isPublic ? 'Моя публичная страница' : 'Настроить публичность'}
        </TransitionLink>
      </section>
      <section className="sl-panel sl-profile-wide sl-profile-stats" aria-label="Ваш ритм">
        <h2 className="text-lg font-semibold">Ваш ритм</h2>
        <dl>
          <div>
            <dt>предстоящих участий</dt>
            <dd aria-busy={participationsLoading || undefined}>
              {participationsLoading ? <StatSkeleton /> : (participations.data?.total ?? '—')}
            </dd>
          </div>
          <div>
            <dt>создано встреч</dt>
            <dd aria-busy={ownEventsLoading || undefined}>
              {ownEventsLoading ? <StatSkeleton /> : (ownEvents.data?.total ?? '—')}
            </dd>
          </div>
          <div>
            <dt>профиля заполнено</dt>
            <dd>{profile.completeness}%</dd>
          </div>
        </dl>
        {statisticsUnavailable && (
          <p role="status" className="mt-5 flex flex-wrap items-center gap-x-2 text-base">
            Часть статистики недоступна.
            <Button
              variant="ghost"
              className="h-auto min-h-12 px-2 text-base font-semibold text-accent underline underline-offset-4 outline-none focus-visible:outline-solid focus-visible:outline-(length:--sl-focus-width) focus-visible:outline-offset-(--sl-focus-offset) focus-visible:outline-focus focus-visible:ring-0"
              onPress={() => {
                void participations.refetch();
                void ownEvents.refetch();
              }}
            >
              Повторить загрузку
            </Button>
          </p>
        )}
      </section>
      <ProfileSchedule />
      <section
        className="sl-panel sl-profile-feature sl-profile-feature--orange"
        aria-busy={participationsLoading || undefined}
      >
        <p className="text-lg">Ближайшая встреча</p>
        <h2>
          {participationsLoading ? (
            <>
              <span className="sr-only">Загружаем встречи…</span>
              <Skeleton className="h-[1.15em] rounded-xl bg-(--sl-on-brand)/25" containerClassName="w-4/5 max-w-full" />
            </>
          ) : (
            (nextEvent?.title ?? (participations.isError ? 'Посмотрите ваши участия' : 'Найдите свою компанию'))
          )}
        </h2>
        {participationsLoading ? (
          <Skeleton className="h-6 rounded-xl bg-(--sl-on-brand)/25" containerClassName="w-3/5 max-w-full" />
        ) : (
          <p>
            {nextEvent ? (
              <>
                <EventTime startsAt={nextEvent.startsAt} locationType={nextEvent.locationType} /> · {nextEvent.location}
              </>
            ) : (
              'Ваши записи и их состояния всегда под рукой.'
            )}
          </p>
        )}
        {participationsLoading ? (
          <Skeleton
            className="h-13 rounded-(--sl-radius-control) bg-(--sl-on-brand)/25"
            containerClassName="w-40 max-w-full"
          />
        ) : (
          <TransitionLink
            href={nextEvent ? getPublicEventRoute(nextEvent.id) : ERoutesEnum.MyParticipations}
            className={primaryButtonClassName}
          >
            {nextEvent ? 'О встрече' : 'Все участия'}
            <ArrowRight width={18} height={18} className="shrink-0" aria-hidden="true" />
          </TransitionLink>
        )}
      </section>
      <section className="sl-panel sl-profile-feature">
        <p className="text-lg text-accent">Собрать людей</p>
        <h2>Ваша встреча начинается здесь</h2>
        <p className="text-zinc-600">
          Предложите свой спорт, место и время. Управляйте встречами и заявками в одном разделе.
        </p>
        <TransitionLink href={ERoutesEnum.MyEvents} className={primaryButtonClassName}>
          Организую <ArrowRight width={18} height={18} className="shrink-0" aria-hidden="true" />
        </TransitionLink>
      </section>
      <section className="sl-panel sl-profile-wide">
        <h2 className="text-lg font-semibold">Интересы</h2>
        <div className="my-5 flex flex-wrap gap-2">
          {profile.interests.length ? (
            profile.interests.map(({ sport }) => (
              <span key={sport.id} className="rounded-xl border border-border px-3 py-2 text-base wrap-break-word">
                {sport.name}
              </span>
            ))
          ) : (
            <p className="text-base text-muted">Выберите любимые виды спорта — подберём встречи по интересам.</p>
          )}
        </div>
        <TransitionLink href={`${ERoutesEnum.Profile}?tab=settings`} className={primaryButtonClassName}>
          Изменить предпочтения <ArrowRight width={18} height={18} className="shrink-0" aria-hidden="true" />
        </TransitionLink>
      </section>
    </div>
  );
};
