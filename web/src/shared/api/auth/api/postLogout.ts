import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { MutationObserverOptions, mutationOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';

/** Отзывает текущую сессию на бэкенде (204). Куки после этого чистит `/api/v1/panic-logout`. */
export const postLogout = async (): Promise<void> => {
  const response = await authApiClient.POST('/api/v1/logout');

  handleTanstackApiResponse<void>(response);
};

export const getPostLogoutMutationOptions = (
  additionalOptions?: Omit<MutationObserverOptions<void, Error, void>, 'mutationKey' | 'mutationFn'>,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.PostLogout],
    mutationFn: postLogout,
    ...additionalOptions,
  });
