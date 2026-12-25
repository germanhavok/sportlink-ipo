import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { type MutationObserverOptions, mutationOptions, type QueryClient } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import { invalidateInvites } from './invalidateInvites';

export interface IDeleteEventInviteVariables {
  eventId: number;
  inviteId: number;
}

/** Отзывает ссылку (`DELETE /events/{id}/invites/{inviteId}`, 204 без тела). */
export const deleteEventInvite = async ({ eventId, inviteId }: IDeleteEventInviteVariables): Promise<void> => {
  const response = await authApiClient.DELETE('/api/v1/events/{id}/invites/{inviteId}', {
    params: { path: { id: eventId, inviteId } },
  });
  handleTanstackApiResponse(response);
};

type IOptions = Omit<MutationObserverOptions<void, Error, IDeleteEventInviteVariables>, 'mutationKey' | 'mutationFn'>;

/** Список перечитывается и после ошибки: ссылку могли отозвать в другом окне или она уже недоступна. */
export const getDeleteEventInviteMutationOptions = (queryClient: QueryClient, additionalOptions?: IOptions) =>
  mutationOptions({
    mutationKey: [EMutationEnum.RevokeEventInvite],
    mutationFn: deleteEventInvite,
    ...additionalOptions,
    onSettled: async (...args) => {
      await invalidateInvites(queryClient, args[2].eventId);
      return additionalOptions?.onSettled?.(...args);
    },
  });
