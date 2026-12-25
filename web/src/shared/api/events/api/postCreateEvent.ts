import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { MutationObserverOptions, mutationOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { components } from '../../schema/auth-service';
import { getPublishedEventPath } from '../model/publishedEvent';

export type { ICreatedEvent } from '../model/publishedEvent';
export { getPublishedEventPath };

export type ICreateEventBody = components['schemas']['CreateEventDto'];

/** Публикует мероприятие сразу (`POST /events`). Черновика нет. */
export const postCreateEvent = async (body: ICreateEventBody) => {
  const response = await authApiClient.POST('/api/v1/events', { body });
  return handleTanstackApiResponse(response);
};

export const getPostCreateEventMutationOptions = (
  additionalOptions?: Omit<
    MutationObserverOptions<Awaited<ReturnType<typeof postCreateEvent>>, Error, ICreateEventBody>,
    'mutationKey' | 'mutationFn'
  >,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.CreateEvent],
    mutationFn: postCreateEvent,
    ...additionalOptions,
  });
