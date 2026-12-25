'use client';

import { disablePushOnThisDevice } from '@/features/push-notifications';
import { getPostLogoutMutationOptions } from '@/shared/api/auth/api/postLogout';
import { PANIC_LOGOUT_URL } from '@/shared/lib/constants/routesEnum';
import { ArrowRightFromSquare } from '@gravity-ui/icons';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

/**
 * Завершает сессию и очищает cookie даже при ошибке отзыва на сервере. Пуш-токен сессии бэкенд отключает
 * при выходе сам, а браузер параллельно отписывается от FCM.
 * Перед выходом вызывает onAction, чтобы закрыть мобильное меню.
 */
export const LogoutButton = ({ className, onAction }: { className?: string; onAction?: () => void }) => {
  const { mutateAsync: logout } = useMutation(getPostLogoutMutationOptions());
  const [isLeaving, setIsLeaving] = useState(false);
  const handleLogout = async () => {
    setIsLeaving(true);
    onAction?.();
    try {
      const [logoutResult] = await Promise.allSettled([logout(), disablePushOnThisDevice()]);
      if (logoutResult.status === 'rejected') {
        console.error('Не удалось отозвать сессию на сервере', logoutResult.reason);
      }
    } finally {
      window.location.assign(PANIC_LOGOUT_URL);
    }
  };

  return (
    <button type="button" className={className} disabled={isLeaving} onClick={() => void handleLogout()}>
      <ArrowRightFromSquare width={21} height={21} aria-hidden="true" />
      {isLeaving ? 'Выходим…' : 'Выйти'}
    </button>
  );
};
