import { getMyProfileQueryOptions } from '@/shared/api/profile/api/getMyProfile';
import { getRecommendedEventsQueryOptions } from '@/shared/api/recommendations/api/getRecommendedEvents';
import type { IGetRecommendedEventsQuery } from '@/shared/api/recommendations/model/types';

export interface IForYouPreferences {
  age?: number;
  radiusMode: 'preferred' | 'strict';
}

/** Изолирует профиль текущим участником, сохраняя общий префикс для обновления настроек. */
export const getForYouProfileQueryOptions = (viewerId: number | null | undefined, isParticipant: boolean) => {
  const options = getMyProfileQueryOptions();
  return {
    ...options,
    queryKey: [...options.queryKey, viewerId === undefined ? 'loading' : `viewer:${viewerId}`],
    enabled: isParticipant && viewerId !== undefined && viewerId !== null,
    staleTime: 0,
    gcTime: 0,
  };
};

/** Разделяет персональную выдачу между аккаунтами; гость и организации получают публичную подборку. */
export const getForYouEventsQueryOptions = (
  query: IGetRecommendedEventsQuery,
  viewerId: number | null | undefined,
  isParticipant: boolean,
) => {
  const options = getRecommendedEventsQueryOptions(query, !isParticipant);
  return {
    ...options,
    queryKey: [...options.queryKey, viewerId === undefined ? 'loading' : `viewer:${viewerId}`],
    enabled: viewerId !== undefined,
    staleTime: 0,
    gcTime: 0,
  };
};
