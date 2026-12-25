import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { MutationObserverOptions, mutationOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';

/**
 * Отменяет запись или отзывает заявку (`DELETE /events/{id}/participation`, 204 без тела).
 * При 204 `openapi-fetch` отдаёт `data: undefined`, а `handleTanstackApiResponse` проверяет только `response.ok`.
 */
export const deleteLeaveEvent = async (eventId: number): Promise<void> => {
  const response = await authApiClient.DELETE('/api/v1/events/{id}/participation', {
    params: { path: { id: eventId } },
  });
  handleTanstackApiResponse(response);
};

export const getDeleteLeaveEventMutationOptions = (
  eventId: number,
  additionalOptions?: Omit<MutationObserverOptions<void, Error, void>, 'mutationKey' | 'mutationFn'>,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.LeaveEvent, eventId],
    mutationFn: () => deleteLeaveEvent(eventId),
    ...additionalOptions,
  });
