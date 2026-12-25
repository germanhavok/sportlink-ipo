import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { MutationObserverOptions, mutationOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { ICreateInvitation } from '../model/types';

/**
 * Адресное приглашение (E3): одноразовая ссылка и уведомление `invitation_received` выбранному человеку.
 * 409 — человек уже приглашён, уже записан, заблокирован или запись закрыта.
 */
export const postEventInvitation = async (eventId: number, body: ICreateInvitation) => {
  const response = await authApiClient.POST('/api/v1/events/{id}/invitations', {
    params: { path: { id: eventId } },
    body,
  });
  return handleTanstackApiResponse(response);
};

export const getPostEventInvitationMutationOptions = (
  eventId: number,
  additionalOptions?: Omit<
    MutationObserverOptions<Awaited<ReturnType<typeof postEventInvitation>>, Error, ICreateInvitation>,
    'mutationKey' | 'mutationFn'
  >,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.PostEventInvitation, eventId],
    mutationFn: (body: ICreateInvitation) => postEventInvitation(eventId, body),
    ...additionalOptions,
  });
