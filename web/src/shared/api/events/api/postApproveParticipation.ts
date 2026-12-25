import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { type MutationObserverOptions, mutationOptions, type QueryClient } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IOrganizerParticipation } from './getEventParticipations';
import { invalidateOrganizerEvent } from './invalidateOrganizerEvent';

export interface IApproveParticipationVariables {
  eventId: number;
  participationId: number;
}

/** Принимает заявку; 409 — мест нет или заявка уже обработана. */
export const postApproveParticipation = async ({
  eventId,
  participationId,
}: IApproveParticipationVariables): Promise<IOrganizerParticipation> =>
  handleTanstackApiResponse(
    await authApiClient.POST('/api/v1/events/{id}/participations/{pid}/approve', {
      params: { path: { id: eventId, pid: participationId } },
    }),
  );

type IOptions = Omit<
  MutationObserverOptions<IOrganizerParticipation, Error, IApproveParticipationVariables>,
  'mutationKey' | 'mutationFn'
>;

/** После ответа (в том числе ошибочного) состав и счётчики перечитываются: решение могли принять в другом окне. */
export const getPostApproveParticipationMutationOptions = (queryClient: QueryClient, additionalOptions?: IOptions) =>
  mutationOptions({
    mutationKey: [EMutationEnum.ApproveParticipation],
    mutationFn: postApproveParticipation,
    ...additionalOptions,
    onSettled: async (...args) => {
      await invalidateOrganizerEvent(queryClient, args[2].eventId);
      return additionalOptions?.onSettled?.(...args);
    },
  });
