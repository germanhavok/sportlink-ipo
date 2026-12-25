import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { mutationOptions, type MutationObserverOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IMarkNotificationsRead } from '../model/types';

/** Отмечает указанные уведомления прочитанными; без ids отмечает все уведомления аккаунта. */
export const markNotificationsRead = async (body: IMarkNotificationsRead) => {
  const response = await authApiClient.POST('/api/v1/me/notifications/read', { body });
  return handleTanstackApiResponse(response);
};

export const getMarkNotificationsReadMutationOptions = (
  additionalOptions?: Omit<
    MutationObserverOptions<Awaited<ReturnType<typeof markNotificationsRead>>, Error, IMarkNotificationsRead>,
    'mutationKey' | 'mutationFn'
  >,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.MarkNotificationsRead],
    mutationFn: markNotificationsRead,
    ...additionalOptions,
  });
