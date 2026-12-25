import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { type MutationObserverOptions, mutationOptions, type QueryClient } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IOrganizerParticipation } from './getEventParticipations';
import { invalidateOrganizerEvent } from './invalidateOrganizerEvent';

export interface IRemoveParticipationVariables {
  eventId: number;
  participationId: number;
  /** Обязательная причина 5..500 символов: участник увидит её в статусе и уведомлении. */
  reason: string;
}

/** Исключает участника с причиной (`POST /events/{id}/participations/{pid}/remove`); 409 — статус уже не активный. */
export const postRemoveParticipation = async ({
  eventId,
  participationId,
  reason,
}: IRemoveParticipationVariables): Promise<IOrganizerParticipation> =>
  handleTanstackApiResponse(
    await authApiClient.POST('/api/v1/events/{id}/participations/{pid}/remove', {
      params: { path: { id: eventId, pid: participationId } },
      body: { reason },
    }),
  );

type IOptions = Omit<
  MutationObserverOptions<IOrganizerParticipation, Error, IRemoveParticipationVariables>,
  'mutationKey' | 'mutationFn'
>;

/** Состав, счётчики и публичные списки перечитываются после решения в любом окне. */
export const getPostRemoveParticipationMutationOptions = (queryClient: QueryClient, additionalOptions?: IOptions) =>
  mutationOptions({
    mutationKey: [EMutationEnum.RemoveParticipation],
    mutationFn: postRemoveParticipation,
    ...additionalOptions,
    onSettled: async (...args) => {
      await invalidateOrganizerEvent(queryClient, args[2].eventId);
      return additionalOptions?.onSettled?.(...args);
    },
  });
