'use client';

import { useAuthModalStore } from '@/features/auth-modal';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { cn } from '@/shared/lib/cn';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { HeaderHint } from '@/shared/ui/HeaderHint';
import { Skeleton } from '@/shared/ui/Skeleton';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Person } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { LogoutButton } from './LogoutButton';

export interface IAccountMenuProps {
  className?: string;
  onAction?: () => void;
}

/** Открывает профиль, кабинет организации или вход; перед действием вызывает onAction, чтобы закрыть мобильное меню. */
export const AccountMenu = ({ className, onAction }: IAccountMenuProps) => {
  const { data: me, isPending } = useQuery(getMeQueryOptions());
  const openAuthModal = useAuthModalStore((store) => store.open);
  const hintId = useId();
  const buttonClassName = cn('sl-header-action', className);

  if (isPending) {
    return (
      <div role="status" aria-label="Проверяем аккаунт" className={className}>
        <Skeleton className="h-(--sl-touch-min) w-32 rounded-(--sl-radius-control)" />
      </div>
    );
  }
  if (me?.role === 'admin') return <LogoutButton className={buttonClassName} onAction={onAction} />;
  if (me) {
    return (
      <HeaderHint id={hintId} text="Всё моё здесь">
        <TransitionLink
          href={me.role === 'organization' ? ERoutesEnum.MyOrganization : ERoutesEnum.Profile}
          aria-label="Профиль"
          className={buttonClassName}
          aria-describedby={hintId}
          onClick={onAction}
        >
          <Person width={20} height={20} aria-hidden="true" />
          <span>Профиль</span>
        </TransitionLink>
      </HeaderHint>
    );
  }
  return (
    <Button
      className={buttonClassName}
      onPress={() => {
        onAction?.();
        openAuthModal();
      }}
    >
      <Person width={20} height={20} className="size-5" aria-hidden="true" />
      <span>Войти</span>
    </Button>
  );
};
