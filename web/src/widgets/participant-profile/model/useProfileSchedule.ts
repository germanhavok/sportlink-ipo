'use client';

import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { shouldRetryRequest } from '@/shared/api/errors';
import { eventKeys } from '@/shared/api/myEvents';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { useQuery } from '@tanstack/react-query';
import { getProfileSchedule, type IProfileScheduleItem, type IProfileScheduleMode } from './schedule';

interface IProfileScheduleResult {
  items: IProfileScheduleItem[];
  isPending: boolean;
  isError: boolean;
  isFetching: boolean;
  refetch: () => unknown;
}

/**
 * Возвращает полное расписание текущего участника с отдельным кешем для каждого аккаунта и режима.
 * Сохраняет префиксы инвалидации записей и своих мероприятий. Все страницы периода загружаются
 * сразу для общей сортировки; постепенным показом результатов управляет интерфейс.
 */
export const useProfileSchedule = (mode: IProfileScheduleMode): IProfileScheduleResult => {
  const meQuery = useQuery(getMeQueryOptions());
  const userId = meQuery.data?.role === 'user' ? meQuery.data.id : undefined;
  const scheduleQuery = useQuery({
    queryKey:
      mode === 'participating'
        ? [EQueryEnum.GetMyParticipations, userId ?? null, 'profile-schedule', mode]
        : [...eventKeys.all, 'profile-schedule', userId ?? null, mode],
    queryFn: ({ signal }) => getProfileSchedule(mode, signal),
    enabled: userId !== undefined,
    retry: shouldRetryRequest,
  });

  return {
    items: userId === undefined ? [] : (scheduleQuery.data ?? []),
    isPending: meQuery.isPending || (userId !== undefined && scheduleQuery.isPending),
    isError: meQuery.isError || (userId !== undefined && scheduleQuery.isError),
    isFetching: meQuery.isFetching || (userId !== undefined && scheduleQuery.isFetching),
    refetch: () => (userId === undefined ? meQuery.refetch() : scheduleQuery.refetch()),
  };
};
