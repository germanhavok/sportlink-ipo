'use client';

import { getRegisterRoute } from '@/features/registration';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getPublicOrganizationsQueryOptions } from '@/shared/api/organizations/api/getPublicOrganizations';
import { cn } from '@/shared/lib/cn';
import { getOrganizationRoute } from '@/shared/lib/constants/routesEnum';
import { Skeleton } from '@/shared/ui/Skeleton';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import styles from '@/shared/ui/styles/Introductions.module.css';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { ArrowRight, Persons } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { getMonogram, resolveOrganizationPanel } from '../model/introductions';

/** Сколько одобренных организаций загружаем, чтобы выбрать самую полно заполненную. */
const ORGANIZATIONS_SAMPLE_LIMIT = 100;

/** Знакомит с настоящим участником и одобренной организацией через их публичные страницы. */
export const CommunityIntroductions = () => (
  <div className={styles.panels}>
    <OrganizationIntroduction />
  </div>
);

/**
 * Панель «Здравствуйте, мы — …»: случайная из самых полно заполненных одобренных организаций.
 * Без организаций гостю предлагает добавить свою, а вошедшему не показывается.
 */
const OrganizationIntroduction = () => {
  const [sample] = useState(() => Math.random());
  const me = useQuery(getMeQueryOptions());
  const organizations = useQuery(getPublicOrganizationsQueryOptions({ page: 1, limit: ORGANIZATIONS_SAMPLE_LIMIT }));
  const state = resolveOrganizationPanel({
    organizations: organizations.data?.items,
    isPending: organizations.isPending,
    isError: organizations.isError,
    isGuest: me.isPending ? undefined : !me.isError && !me.data,
    sample,
  });

  if (state.kind === 'hidden') return null;

  return (
    <section className={cn(styles.panel, styles.organization)} aria-label="Знакомство с организацией">
      {state.kind === 'loading' ? (
        <div className={styles.copy} role="status" aria-busy="true" aria-label="Загружаем организацию">
          <Skeleton loading className="h-6 w-40 rounded-(--sl-radius-control)" />
          <Skeleton loading containerClassName="mt-3" className="h-10 w-3/4 rounded-(--sl-radius-control)" />
          <Skeleton loading containerClassName="mt-4" className="h-16 w-full rounded-(--sl-radius-inner)" />
          <span className="sr-only">Загружаем организацию…</span>
        </div>
      ) : state.kind === 'error' ? (
        <>
          <div className={styles.copy}>
            <p className={styles.eyebrow}>Клубы и сообщества</p>
            <h2 className={styles.title}>Знакомство чуть позже</h2>
            <p className={styles.body}>Не удалось загрузить организации.</p>
          </div>
          <Button className={cn(secondaryButtonClassName, styles.action)} onPress={() => void organizations.refetch()}>
            Повторить
          </Button>
        </>
      ) : state.kind === 'organization' ? (
        <>
          <div className={styles.copy}>
            <p className={styles.eyebrow}>Здравствуйте, мы —</p>
            <h2 className={styles.title}>{state.organization.name}</h2>
            {state.organization.description.trim() && <p className={styles.body}>{state.organization.description}</p>}
            <ul className={styles.facts} aria-label="Город и виды спорта">
              {state.organization.city && <li>{state.organization.city}</li>}
              {state.organization.sports.slice(0, 2).map((sport) => (
                <li key={sport.id}>{sport.name}</li>
              ))}
            </ul>
          </div>
          <div className={styles.artwork} aria-hidden="true">
            <span className={styles.monogram}>{getMonogram(state.organization.name)}</span>
          </div>
          <TransitionLink
            href={getOrganizationRoute(state.organization.id)}
            className={cn(secondaryButtonClassName, styles.action)}
          >
            Об организации <ArrowRight width={20} height={20} aria-hidden="true" />
          </TransitionLink>
        </>
      ) : (
        <>
          <div className={styles.copy}>
            <p className={styles.eyebrow}>Клубы и сообщества</p>
            <h2 className={styles.title}>Соберите свою команду</h2>
            <p className={styles.body}>Проводите встречи от имени клуба или организации.</p>
          </div>
          <div className={styles.artwork} aria-hidden="true">
            <span className={styles.symbol}>
              <Persons />
            </span>
          </div>
          <TransitionLink
            href={getRegisterRoute('organization')}
            className={cn(secondaryButtonClassName, styles.action)}
          >
            Добавить организацию <ArrowRight width={20} height={20} aria-hidden="true" />
          </TransitionLink>
        </>
      )}
    </section>
  );
};
