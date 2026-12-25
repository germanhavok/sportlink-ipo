'use client';

import { PublicInterests } from '@/features/public-profile/ui/PublicInterests';
import { PublicPersonAvatar } from '@/features/public-profile/ui/PublicPersonAvatar';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getFeaturedPeopleQueryOptions } from '@/shared/api/publicProfiles/api';
import { cn } from '@/shared/lib/cn';
import { getPublicProfileRoute } from '@/shared/lib/constants/routesEnum';
import { Skeleton } from '@/shared/ui/Skeleton';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { useQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { HOME_STORIES_LIMIT, selectSuccessStories } from '../model/introductions';
import styles from './HomePage.module.css';

/**
 * «Истории участников»: отзывы из одобренных публичных профилей (`featured-people`).
 * Человек из панели «Привет, я — …» не повторяется. Пока идёт загрузка — скелетон карточек; при ошибке
 * или без отзывов блок не рисуется, вымышленных историй не бывает.
 */
export const SuccessStories = () => {
  const headingId = useId();
  const me = useQuery(getMeQueryOptions());
  const viewerId = me.isPending || me.isError ? undefined : (me.data?.id ?? null);
  const people = useQuery(getFeaturedPeopleQueryOptions(viewerId));
  const stories = selectSuccessStories(people.data?.items);
  // Подборка ждёт ответ сессии (запрос отключён, пока `viewerId` неизвестен), поэтому ждём и её.
  const isLoading = me.isPending || (viewerId !== undefined && people.isPending);

  if (isLoading) {
    return (
      <section className="sl-section" role="status" aria-busy="true" aria-label="Загружаем истории участников">
        <div className="sl-section-head">
          <Skeleton loading className="h-8 w-56 rounded-lg" />
        </div>
        <div className={styles.stories}>
          {Array.from({ length: HOME_STORIES_LIMIT }, (_, index) => (
            <Skeleton
              key={index}
              loading
              containerClassName="w-full"
              className="h-72 rounded-(--sl-radius-card) sm:h-64"
            />
          ))}
        </div>
      </section>
    );
  }

  if (stories.length === 0) return null;

  return (
    <section className="sl-section" aria-labelledby={headingId}>
      <div className="sl-section-head">
        <h2 id={headingId}>Истории участников</h2>
      </div>
      <ul className={styles.stories}>
        {stories.map((person) => (
          <li key={person.userId} className={styles.story}>
            <blockquote className={styles.storyQuote}>
              <p>«{person.quote.trim()}»</p>
            </blockquote>
            <div className={styles.storyAuthor}>
              <PublicPersonAvatar
                name={person.name}
                photoUrl={person.hasPhoto ? person.photoUrl : null}
                className={styles.storyAvatar}
              />
              <p className={styles.storyName}>{person.name}</p>
            </div>
            {person.interests.length > 0 && <PublicInterests interests={person.interests.slice(0, 3)} />}
            <TransitionLink
              href={getPublicProfileRoute(person.userId)}
              className={cn(secondaryButtonClassName, styles.storyAction)}
            >
              Открыть профиль<span className="sr-only">: {person.name}</span>
            </TransitionLink>
          </li>
        ))}
      </ul>
    </section>
  );
};
