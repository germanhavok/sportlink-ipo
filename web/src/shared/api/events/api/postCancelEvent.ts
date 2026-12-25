import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { type MutationObserverOptions, mutationOptions, type QueryClient } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import { versionHeader } from '../../myEvents';
import type { components } from '../../schema/auth-service';
import { invalidateOrganizerEvent } from './invalidateOrganizerEvent';

type IEvent = components['schemas']['EventDto'];

export interface ICancelEventVariables {
  eventId: number;
  /** Версия загруженной карточки: сервер требует `If-Match`, при расхождении отвечает 412. */
  version: number;
  reason?: string;
}

/** Отменяет мероприятие окончательно (`POST /events/{id}/cancel`); участники получают уведомление. */
export const postCancelEvent = async ({ eventId, version, reason }: ICancelEventVariables): Promise<IEvent> =>
  handleTanstackApiResponse<IEvent>(
    await authApiClient.POST('/api/v1/events/{id}/cancel', {
      params: { path: { id: eventId }, header: versionHeader(version) },
      body: { reason: reason?.trim() || undefined },
    }),
  );

type IOptions = Omit<MutationObserverOptions<IEvent, Error, ICancelEventVariables>, 'mutationKey' | 'mutationFn'>;

export const getPostCancelEventMutationOptions = (queryClient: QueryClient, additionalOptions?: IOptions) =>
  mutationOptions({
    mutationKey: [EMutationEnum.CancelEvent],
    mutationFn: postCancelEvent,
    ...additionalOptions,
    onSettled: async (...args) => {
      await invalidateOrganizerEvent(queryClient, args[2].eventId);
      return additionalOptions?.onSettled?.(...args);
    },
  });
