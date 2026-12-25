'use client';

import { getPutMySportMutationOptions } from '@/shared/api/profile/api/putMySport';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { useMutation, useQueryClient } from '@tanstack/react-query';

/**
 * Сохраняет уровень и роли по виду спорта. После ответа меняются заполненность профиля и подборка —
 * перечитываем обе, даже при ошибке: сервер мог успеть сохранить. Не ждём перечитывания, чтобы не задерживать запись.
 */
export const useSaveSportLevel = () => {
  const queryClient = useQueryClient();

  return useMutation(
    getPutMySportMutationOptions({
      onSettled: () => {
        void queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetMyProfile] });
        void queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetRecommendedEvents] });
      },
    }),
  );
};
