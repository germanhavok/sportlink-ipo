'use client';

import { getApiErrorStatus } from '@/shared/api/errors';
import { getDeleteLeaveEventMutationOptions } from '@/shared/api/events/api/deleteLeaveEvent';
import { invalidateOrganizerEvent } from '@/shared/api/events/api/invalidateOrganizerEvent';
import { getPostJoinEventMutationOptions } from '@/shared/api/events/api/postJoinEvent';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { IJoinPayload } from './types';

const invalidateEventCard = (queryClient: QueryClient, eventId: number) =>
  Promise.all([
    invalidateOrganizerEvent(queryClient, eventId),
    queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetMyParticipations] }),
  ]);

/** Обновляет публичную карточку, кабинет организатора, состав и мои записи до завершения мутации. */
export const invalidateAfterChange = async (queryClient: QueryClient, eventId: number) => {
  void queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetRecommendedEvents] });
  await invalidateEventCard(queryClient, eventId);
};

/** Запись на мероприятие / подача заявки. Колбэки (`onSuccess`, `onError`) передаёт вызывающий в `mutate(body, options)`. */
export const useJoinEvent = (eventId: number) => {
  const queryClient = useQueryClient();

  return useMutation(
    getPostJoinEventMutationOptions(eventId, {
      onSuccess: () => invalidateAfterChange(queryClient, eventId),
      // 409 — состояние изменилось гонкой (места закончились, запись уже есть): карточка устарела
      onError: (error) => {
        if (getApiErrorStatus(error) === 409) {
          void invalidateEventCard(queryClient, eventId);
        }
      },
    }),
  );
};

/** Отмена записи / отзыв заявки. */
export const useLeaveEvent = (eventId: number) => {
  const queryClient = useQueryClient();

  return useMutation(
    getDeleteLeaveEventMutationOptions(eventId, {
      onSuccess: () => invalidateAfterChange(queryClient, eventId),
      onError: (error) => {
        if (getApiErrorStatus(error) === 409) {
          void invalidateEventCard(queryClient, eventId);
        }
      },
    }),
  );
};

export type { IJoinPayload };
