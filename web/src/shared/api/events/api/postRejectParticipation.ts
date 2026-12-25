import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { type MutationObserverOptions, mutationOptions, type QueryClient } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IOrganizerParticipation } from './getEventParticipations';
import { invalidateOrganizerEvent } from './invalidateOrganizerEvent';

export interface IRejectParticipationVariables {
  eventId: number;
  participationId: number;
  /** Необязательная причина: уходит участнику в уведомлении. */
  reason?: string;
}

/** Отклоняет заявку; пустая причина не отправляется. */
export const postRejectParticipation = async ({
  eventId,
  participationId,
  reason,
}: IRejectParticipationVariables): Promise<IOrganizerParticipation> =>
  handleTanstackApiResponse(
    await authApiClient.POST('/api/v1/events/{id}/participations/{pid}/reject', {
      params: { path: { id: eventId, pid: participationId } },
      body: { reason: reason?.trim() || undefined },
    }),
  );

type IOptions = Omit<
  MutationObserverOptions<IOrganizerParticipation, Error, IRejectParticipationVariables>,
  'mutationKey' | 'mutationFn'
>;

export const getPostRejectParticipationMutationOptions = (queryClient: QueryClient, additionalOptions?: IOptions) =>
  mutationOptions({
    mutationKey: [EMutationEnum.RejectParticipation],
    mutationFn: postRejectParticipation,
    ...additionalOptions,
    onSettled: async (...args) => {
      await invalidateOrganizerEvent(queryClient, args[2].eventId);
      return additionalOptions?.onSettled?.(...args);
    },
  });
