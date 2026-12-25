'use client';

import { getUserRoleLabel } from '@/entities/account/model/roles';
import { LogoutButton } from '@/features/account-menu/ui/LogoutButton';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { Skeleton } from '@/shared/ui/Skeleton';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Calendar, Gear, Person, Plus } from '@gravity-ui/icons';
import { useQuery } from '@tanstack/react-query';
import { usePathname, useSearchParams } from 'next/navigation';

/** Показывает аккаунт и навигацию кабинета с учётом роли. Отличает представителя от организации. */
export const AccountSidebar = () => {
  const { data: me, isPending, isError } = useQuery(getMeQueryOptions());
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const settings = searchParams.get('tab') === 'settings';
  const publicPage = searchParams.get('tab') === 'public';
  const items = [
    ...(me ? [{ href: ERoutesEnum.Feed, label: 'Лента', Icon: Calendar, active: pathname === ERoutesEnum.Feed }] : []),
    ...(me?.role === 'user'
      ? [
          {
            href: ERoutesEnum.Profile,
            label: 'Обзор',
            Icon: Person,
            active: pathname === ERoutesEnum.Profile && !settings && !publicPage,
          },
          {
            href: ERoutesEnum.MyParticipations,
            label: 'Участия',
            Icon: Calendar,
            active: pathname === ERoutesEnum.MyParticipations,
          },
          {
            href: `${ERoutesEnum.Profile}?tab=public`,
            label: 'Публичная страница',
            Icon: Person,
            active: pathname === ERoutesEnum.Profile && publicPage,
          },
        ]
      : []),
    ...(me?.role === 'user' || me?.role === 'organization'
      ? [
          {
            href: ERoutesEnum.MyEvents,
            label: 'Организую',
            Icon: Plus,
            active: pathname.startsWith(ERoutesEnum.MyEvents),
          },
        ]
      : []),
    ...(me?.role === 'organization'
      ? [
          {
            href: ERoutesEnum.MyOrganization,
            label: 'Моя организация',
            Icon: Person,
            active: pathname === ERoutesEnum.MyOrganization,
          },
        ]
      : []),
    ...(me?.role === 'user'
      ? [
          {
            href: `${ERoutesEnum.Profile}?tab=settings`,
            label: 'Настройки',
            Icon: Gear,
            active: pathname === ERoutesEnum.Profile && settings,
          },
        ]
      : []),
  ];

  return (
    <aside className="sl-sidebar" aria-label="Личный кабинет" aria-busy={isPending}>
      {isPending ? (
        // Размер как у .sl-avatar: 85px в мобильной сетке (до 760px), 104px на десктопе
        <Skeleton
          containerClassName="w-[85px] min-[761px]:w-26 max-[760px]:row-span-2"
          className="size-[85px] min-[761px]:size-26 rounded-[22px]"
        />
      ) : (
        <div className="sl-avatar" aria-hidden="true">
          {me ? (
            me.name
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0])
              .join('')
              .toUpperCase()
          ) : (
            <Person width={40} height={40} />
          )}
        </div>
      )}
      <div className="sl-sidebar__name">
        {isPending ? <Skeleton className="h-8 w-full rounded-(--sl-radius-control)" /> : (me?.name ?? 'Ваш кабинет')}
      </div>
      {isPending ? (
        <div className="sl-sidebar__role">
          <Skeleton className="h-5 w-44 rounded-(--sl-radius-control)" />
        </div>
      ) : (
        <p className="sl-sidebar__role">
          {me
            ? me.role === 'organization'
              ? 'Представитель организации'
              : getUserRoleLabel(me.role)
            : isError
              ? 'Не удалось проверить аккаунт'
              : 'Встречи, интересы и планы'}
        </p>
      )}
      {isPending && (
        <div
          role="status"
          aria-label="Загружаем разделы личного кабинета"
          className="mt-6 max-[760px]:col-span-full max-[760px]:mt-3"
        >
          <Skeleton
            count={4}
            containerClassName="gap-[7px] max-[760px]:grid max-[760px]:grid-cols-2 max-[380px]:grid-cols-1"
            className="h-13 rounded-[15px]"
          />
        </div>
      )}
      {items.length > 0 && (
        <nav aria-label="Разделы личного кабинета">
          {items.map(({ href, label, Icon, active }) => (
            <TransitionLink
              key={href}
              href={href}
              className="sl-sidebar__link"
              aria-current={active ? 'page' : undefined}
            >
              <Icon width={21} height={21} aria-hidden="true" />
              {label}
            </TransitionLink>
          ))}
        </nav>
      )}
      {me && <LogoutButton className="sl-sidebar__link mt-4 w-full text-left disabled:opacity-50" />}
    </aside>
  );
};
