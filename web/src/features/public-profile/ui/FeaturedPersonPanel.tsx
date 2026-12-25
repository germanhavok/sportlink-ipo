'use client';

import { useAuthModalStore } from '@/features/auth-modal';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { FEATURED_PEOPLE_QUERY_KEY, getFeaturedPeopleQueryOptions } from '@/shared/api/publicProfiles/api';
import { cn } from '@/shared/lib/cn';
import { ERoutesEnum, getPublicProfileRoute } from '@/shared/lib/constants/routesEnum';
import { Skeleton } from '@/shared/ui/Skeleton';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import styles from '@/shared/ui/styles/Introductions.module.css';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { ArrowRight, Person } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { PublicPersonAvatar } from './PublicPersonAvatar';

export const PUBLIC_PROFILE_EDITOR_ROUTE = `${ERoutesEnum.Profile}?tab=public`;

/**
 * Панель «Привет, я — …»: знакомит с настоящим участником из одобренных публичных профилей.
 * Пустая выдача предлагает рассказать о себе; персональный кэш удаляется при смене зрителя.
 */
export const FeaturedPersonPanel = ({ className }: { className?: string }) => {
  const me = useQuery(getMeQueryOptions());
  const viewerId = me.isPending || me.isError ? undefined : (me.data?.id ?? null);
  const people = useQuery(getFeaturedPeopleQueryOptions(viewerId));
  const queryClient = useQueryClient();
  const openAuth = useAuthModalStore((store) => store.openWithReturn);

  useEffect(() => {
    if (viewerId !== undefined)
      queryClient.removeQueries({
        queryKey: [FEATURED_PEOPLE_QUERY_KEY],
        predicate: (query) => query.queryKey[1] !== viewerId,
      });
  }, [queryClient, viewerId]);

  const person = people.data?.items[0];
  const loading = me.isPending || (viewerId !== undefined && people.isPending);

  const actionClassName = cn(secondaryButtonClassName, styles.action);

  return (
    <section className={cn(styles.panel, styles.person, className)} aria-label="Люди SportLink">
      {loading ? (
        <>
          <div className={styles.copy} aria-busy="true" role="status" aria-label="Знакомимся с участниками">
            <Skeleton loading className="h-6 w-32 rounded-lg" />
            <Skeleton loading className="mt-3 h-10 w-3/4 rounded-xl" />
            <Skeleton loading className="mt-4 h-16 w-full rounded-xl" />
            <span className="sr-only">Знакомимся с участниками…</span>
          </div>
          <div className={styles.artwork} aria-hidden="true">
            <Skeleton circle containerClassName="size-full" className="size-full rounded-full" />
          </div>
          <div className={styles.action} aria-hidden="true">
            <Skeleton containerClassName="w-52 max-w-full" className="h-13 rounded-[15px]" />
          </div>
        </>
      ) : me.isError || people.isError ? (
        <>
          <div className={styles.copy}>
            <p className={styles.eyebrow}>Люди SportLink</p>
            <h2 className={styles.title}>Знакомство чуть позже</h2>
            <p className={styles.body}>Не удалось загрузить истории участников. Попробуйте ещё раз.</p>
          </div>
          <Button className={actionClassName} onPress={() => void (me.isError ? me.refetch() : people.refetch())}>
            Повторить
          </Button>
        </>
      ) : person ? (
        <>
          <div className={styles.copy}>
            <p className={styles.eyebrow}>Привет, я —</p>
            <h2 className={styles.title}>{person.name}</h2>
            {(person.quote || person.bio) && (
              <p className={styles.body}>{person.quote ? `«${person.quote}»` : person.bio}</p>
            )}
            <ul className={styles.facts} aria-label="Спортивные интересы">
              {person.interests.slice(0, 2).map(({ sport }) => (
                <li key={sport.id}>{sport.name}</li>
              ))}
            </ul>
            {person.pastEventsCount > 0 && <p className={styles.history}>Прошедших встреч: {person.pastEventsCount}</p>}
          </div>
          <div className={styles.artwork}>
            <PublicPersonAvatar
              name={person.name}
              photoUrl={person.hasPhoto ? person.photoUrl : null}
              className={styles.avatar}
            />
          </div>
          <TransitionLink href={getPublicProfileRoute(person.userId)} className={actionClassName}>
            Познакомиться <ArrowRight width={20} height={20} aria-hidden="true" />
          </TransitionLink>
        </>
      ) : (
        <>
          <div className={styles.copy}>
            <p className={styles.eyebrow}>Люди SportLink</p>
            <h2 className={styles.title}>Найдите своих</h2>
            <p className={styles.body}>Расскажите о себе — знакомиться будет проще.</p>
          </div>
          <div className={styles.artwork} aria-hidden="true">
            <span className={styles.symbol}>
              <Person />
            </span>
          </div>
          {me.data?.role === 'user' ? (
            <TransitionLink href={PUBLIC_PROFILE_EDITOR_ROUTE} className={actionClassName}>
              Рассказать о себе <ArrowRight width={20} height={20} aria-hidden="true" />
            </TransitionLink>
          ) : !me.data ? (
            <Button className={actionClassName} onPress={() => openAuth(PUBLIC_PROFILE_EDITOR_ROUTE)}>
              Рассказать о себе <ArrowRight width={20} height={20} aria-hidden="true" />
            </Button>
          ) : (
            <TransitionLink href={ERoutesEnum.Events} className={actionClassName}>
              Найти встречу <ArrowRight width={20} height={20} aria-hidden="true" />
            </TransitionLink>
          )}
        </>
      )}
    </section>
  );
};
