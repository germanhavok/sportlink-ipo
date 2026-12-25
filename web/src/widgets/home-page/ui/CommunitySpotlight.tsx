'use client';

import { useAuthModalStore } from '@/features/auth-modal';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getFeaturedPeopleQueryOptions, resolvePublicProfilePhotoUrl } from '@/shared/api/publicProfiles/api';
import { cn } from '@/shared/lib/cn';
import { ERoutesEnum, getPublicProfileRoute } from '@/shared/lib/constants/routesEnum';
import { Skeleton } from '@/shared/ui/Skeleton';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { ArrowRight } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import Image from 'next/image';
import { selectSpotlightPerson } from '../model/introductions';
import styles from './HomePage.module.css';

const PUBLIC_PROFILE_EDITOR_ROUTE = `${ERoutesEnum.Profile}?tab=public`;

/**
 * «Живой пример» рядом с квизом: отзыв настоящего участника из одобренных публичных профилей (`featured-people`).
 * Без одобренных отзывов зовёт рассказать о себе — выдуманных людей не подставляем; при ошибке блок не рисуется.
 */
export const CommunitySpotlight = () => {
  const me = useQuery(getMeQueryOptions());
  const viewerId = me.isPending || me.isError ? undefined : (me.data?.id ?? null);
  const people = useQuery(getFeaturedPeopleQueryOptions(viewerId));
  const openAuth = useAuthModalStore((store) => store.openWithReturn);
  const person = selectSpotlightPerson(people.data?.items);

  if (me.isPending || (viewerId !== undefined && people.isPending)) {
    return (
      <section className={styles.spotlight} aria-busy="true" aria-label="Загружаем отзыв участника">
        <Skeleton loading className="h-5 w-32 rounded-(--sl-radius-control)" />
        <Skeleton loading className="h-24 w-full rounded-(--sl-radius-inner)" />
        <div className="flex items-center gap-3">
          <Skeleton loading circle containerClassName="w-14 shrink-0" className="size-14" />
          <Skeleton loading containerClassName="min-w-0 flex-1" className="h-6 w-40 rounded-(--sl-radius-control)" />
        </div>
        <Skeleton loading className="mt-auto h-14 w-2/3 rounded-(--sl-radius-control)" />
        <span className="sr-only">Загружаем отзыв участника…</span>
      </section>
    );
  }

  if (me.isError || people.isError) return null;

  if (!person) {
    // Организации и админу отзыв участника оставить нельзя — пустой блок им не показываем
    if (me.data && me.data.role !== 'user') return null;
    const action = (
      <>
        Рассказать о себе <ArrowRight width={20} height={20} aria-hidden="true" />
      </>
    );
    return (
      <section className={cn(styles.spotlight, styles.spotlightInvite)} aria-labelledby="home-spotlight-heading">
        <p className={styles.spotlightEyebrow}>Живой пример</p>
        <h2 id="home-spotlight-heading" className={styles.spotlightTitle}>
          Здесь может быть ваша история
        </h2>
        <p className={styles.spotlightText}>
          Расскажите в публичном профиле, как спорт и встречи изменили вашу жизнь. После проверки модератором отзыв
          увидят все, кто только присматривается к SportLink.
        </p>
        {me.data ? (
          <TransitionLink
            href={PUBLIC_PROFILE_EDITOR_ROUTE}
            className={cn(secondaryButtonClassName, styles.spotlightAction)}
          >
            {action}
          </TransitionLink>
        ) : (
          <Button
            className={cn(secondaryButtonClassName, styles.spotlightAction)}
            onPress={() => openAuth(PUBLIC_PROFILE_EDITOR_ROUTE)}
          >
            {action}
          </Button>
        )}
      </section>
    );
  }

  const photoUrl = person.hasPhoto ? resolvePublicProfilePhotoUrl(person.photoUrl) : null;

  return (
    <section
      className={cn(styles.spotlight, photoUrl && styles.spotlightPhoto)}
      aria-labelledby="home-spotlight-heading"
    >
      {photoUrl && (
        // unoptimized: фото профиля не должны попадать в кеш оптимизатора Next.js
        <Image
          src={photoUrl}
          alt=""
          fill
          unoptimized
          sizes="(max-width: 1024px) 100vw, 50vw"
          className={styles.spotlightImage}
          referrerPolicy="no-referrer"
        />
      )}
      <h2 id="home-spotlight-heading" className="sr-only">
        Живой пример
      </h2>
      <div className={styles.spotlightPanel}>
        <figure className={styles.spotlightFigure}>
          <blockquote className={styles.spotlightQuote}>
            <p>«{person.quote.trim()}»</p>
          </blockquote>
          <figcaption className={styles.spotlightName}>{person.name}</figcaption>
        </figure>
        <TransitionLink
          href={getPublicProfileRoute(person.userId)}
          className={cn(secondaryButtonClassName, styles.spotlightAction)}
        >
          Познакомиться <ArrowRight width={20} height={20} aria-hidden="true" />
          <span className="sr-only">: {person.name}</span>
        </TransitionLink>
      </div>
    </section>
  );
};
