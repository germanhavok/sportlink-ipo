'use client';

import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { cn } from '@/shared/lib/cn';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { HeaderHint } from '@/shared/ui/HeaderHint';
import { Skeleton } from '@/shared/ui/Skeleton';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { HeartFill } from '@gravity-ui/icons';
import { useQuery } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import { useId } from 'react';

const items = [
  { href: ERoutesEnum.ForYou, label: 'Для вас' },
  { href: ERoutesEnum.Organizations, label: 'Организации' },
  { href: ERoutesEnum.Sports, label: 'Виды спорта' },
];

/** Показывает публичные разделы, отмечает текущую страницу и поясняет подборку «Для вас» подсказкой. */
export const SiteNavigation = () => {
  const forYouHintId = useId();
  const pathname = usePathname();
  const { data: me, isPending: isMePending } = useQuery(getMeQueryOptions());
  const visibleItems = [...items, ...(me ? [{ href: ERoutesEnum.Feed, label: 'Лента' }] : [])];

  return (
    <nav aria-label="Основная навигация" className="sl-navigation">
      {visibleItems.map(({ href, label }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        const link = (
          <TransitionLink
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            aria-describedby={href === ERoutesEnum.ForYou ? forYouHintId : undefined}
            className={cn('sl-navigation__link', active && 'is-active')}
          >
            {href === ERoutesEnum.ForYou && (
              <HeartFill aria-hidden="true" width="1em" height="1em" className="shrink-0 text-(color:--sl-danger)" />
            )}
            {label}
          </TransitionLink>
        );
        return href === ERoutesEnum.ForYou ? (
          <HeaderHint key={href} id={forYouHintId} text="Упрощаем поиск" align="start">
            {link}
          </HeaderHint>
        ) : (
          link
        );
      })}
      {isMePending && (
        <span aria-hidden="true" className="sl-navigation__link pointer-events-none">
          <Skeleton loading className="h-4 w-14 rounded-md" />
        </span>
      )}
    </nav>
  );
};
