import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { type MutationObserverOptions, mutationOptions, type QueryClient } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { ICreateInviteBody, IInvite } from '../model/types';
import { invalidateInvites } from './invalidateInvites';

export interface ICreateInviteVariables {
  eventId: number;
  body: ICreateInviteBody;
}

/** Создаёт ссылку (`POST /events/{id}/invites`, 201); `url` — относительный путь `/invite/<token>`. */
export const postCreateInvite = async ({ eventId, body }: ICreateInviteVariables): Promise<IInvite> =>
  handleTanstackApiResponse(
    await authApiClient.POST('/api/v1/events/{id}/invites', { params: { path: { id: eventId } }, body }),
  );

type IOptions = Omit<MutationObserverOptions<IInvite, Error, ICreateInviteVariables>, 'mutationKey' | 'mutationFn'>;

export const getPostCreateInviteMutationOptions = (queryClient: QueryClient, additionalOptions?: IOptions) =>
  mutationOptions({
    mutationKey: [EMutationEnum.CreateEventInvite],
    mutationFn: postCreateInvite,
    ...additionalOptions,
    onSuccess: async (...args) => {
      await invalidateInvites(queryClient, args[1].eventId);
      return additionalOptions?.onSuccess?.(...args);
    },
  });
