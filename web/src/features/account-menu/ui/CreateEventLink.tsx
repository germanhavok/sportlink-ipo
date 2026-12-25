'use client';

import { useAuthModalStore } from '@/features/auth-modal';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { cn } from '@/shared/lib/cn';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useId } from 'react';
import { getCreateEntryState } from '../model/createEntryState';

export interface ICreateEventLinkProps {
  className?: string;
  children?: ReactNode;
  onAction?: () => void;
}

/**
 * Рендерит вход в мастер создания встречи. Гостю открывает вход и после него ведёт на мастер;
 * участнику и одобренной организации — сразу. Неодобренной организации объясняет, почему кнопка
 * недоступна. Администратору ничего не рисует.
 * При переданном содержимом сохраняет те же проверки для всей кликабельной карточки.
 * Перед входом или переходом вызывает onAction, чтобы закрыть мобильное меню.
 */
export const CreateEventLink = ({ className, children, onAction }: ICreateEventLinkProps) => {
  const reasonId = useId();
  const { data: me, isPending } = useQuery(getMeQueryOptions());
  const openAuth = useAuthModalStore((store) => store.openWithReturn);

  if (isPending) {
    if (children != null) {
      return (
        <span className={className} role="status" aria-label="Проверяем доступ к созданию встречи" aria-busy="true">
          {/* Содержимое — кнопка в правом нижнем углу карточки: на её месте скелетон той же величины */}
          <Skeleton
            containerClassName="absolute right-6 bottom-[22px] z-3 max-w-[calc(100%-48px)]"
            className="h-13 w-56 max-w-full rounded-[15px]"
          />
        </span>
      );
    }
    return (
      <div role="status" aria-label="Проверяем доступ к созданию встречи">
        <Skeleton className={cn('h-12 w-44 rounded-full', className)} />
      </div>
    );
  }

  const state = getCreateEntryState(me ?? null);

  if (state.status === 'hidden') {
    return null;
  }

  if (state.status === 'login') {
    return (
      <Button
        type="button"
        className={cn(primaryButtonClassName, className)}
        onPress={() => {
          onAction?.();
          openAuth(ERoutesEnum.CreateEvent);
        }}
      >
        {children ?? 'Создать встречу'}
      </Button>
    );
  }

  if (state.status === 'disabled') {
    return (
      <div className="flex max-w-72 flex-col items-start gap-2">
        <Button type="button" isDisabled aria-describedby={reasonId} className={cn(primaryButtonClassName, className)}>
          {children ?? 'Создать встречу'}
        </Button>
        <p id={reasonId} className="text-sm text-zinc-600">
          {state.reason}
        </p>
      </div>
    );
  }

  return (
    <TransitionLink href={ERoutesEnum.CreateEvent} className={cn(primaryButtonClassName, className)} onClick={onAction}>
      {children ?? 'Создать встречу'}
    </TransitionLink>
  );
};
