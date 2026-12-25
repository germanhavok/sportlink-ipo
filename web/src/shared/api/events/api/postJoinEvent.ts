import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { MutationObserverOptions, mutationOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { components } from '../../schema/auth-service';

export type IJoinEventBody = components['schemas']['JoinEventDto'];

/** Записывает на мероприятие или подаёт заявку (`POST /events/{id}/participation`, 201 — `ParticipationDto`). */
export const postJoinEvent = async (eventId: number, body: IJoinEventBody = {}) => {
  const response = await authApiClient.POST('/api/v1/events/{id}/participation', {
    params: { path: { id: eventId } },
    body,
  });
  return handleTanstackApiResponse(response);
};

export const getPostJoinEventMutationOptions = (
  eventId: number,
  additionalOptions?: Omit<
    MutationObserverOptions<Awaited<ReturnType<typeof postJoinEvent>>, Error, IJoinEventBody | undefined>,
    'mutationKey' | 'mutationFn'
  >,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.JoinEvent, eventId],
    mutationFn: (body: IJoinEventBody | undefined) => postJoinEvent(eventId, body),
    ...additionalOptions,
  });
