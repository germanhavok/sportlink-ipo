'use client';

import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { subscribeToForegroundPush } from '../model/foreground';
import { isPushApiAvailable } from '../model/messaging';
import { takePermissionPromptSlot } from '../model/permissionPrompt';
import { syncPushToken } from '../model/pushToken';

/**
 * Подключает пуш-уведомления авторизованному аккаунту: проверяет и при необходимости регистрирует пуш-токен
 * сессии и показывает пуши, пришедшие в открытую вкладку, обновляя колокольчик. Ничего не рендерит.
 */
export const PushNotifications = () => {
  const { data: me } = useQuery(getMeQueryOptions());
  const queryClient = useQueryClient();
  const userId = me?.id;

  useEffect(() => {
    if (userId === undefined) {
      return;
    }

    let isActive = true;
    let unsubscribe: (() => void) | undefined;

    const start = async () => {
      try {
        await syncPushToken({ requestPermission: takePermissionPromptSlot() });
      } catch (error) {
        console.error('Не удалось зарегистрировать пуш-токен', error);
      }

      if (!isActive || !isPushApiAvailable() || Notification.permission !== 'granted') {
        return;
      }

      const stop = await subscribeToForegroundPush(() => {
        void queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetUnreadNotificationsCount, userId] });
        void queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetMyNotifications, userId] });
      });
      if (isActive) {
        unsubscribe = stop;
      } else {
        stop();
      }
    };

    start().catch((error: unknown) => console.error('Не удалось подключить пуш-уведомления', error));

    return () => {
      isActive = false;
      unsubscribe?.();
    };
  }, [userId, queryClient]);

  return null;
};
