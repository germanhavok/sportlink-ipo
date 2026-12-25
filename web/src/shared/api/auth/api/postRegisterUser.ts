import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { MutationObserverOptions, mutationOptions } from '@tanstack/react-query';
import { authApiClientNoAuth } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IRegisterUserRequest } from '../model/types';

export const postRegisterUser = async (body: IRegisterUserRequest) => {
  const response = await authApiClientNoAuth.POST('/api/v1/register', { body });

  return handleTanstackApiResponse(response);
};

export const getPostRegisterUserMutationOptions = (
  additionalOptions?: Omit<
    MutationObserverOptions<
      Awaited<ReturnType<typeof postRegisterUser>>,
      Error,
      Parameters<typeof postRegisterUser>[0]
    >,
    'mutationKey' | 'mutationFn'
  >,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.PostRegisterUser],
    mutationFn: postRegisterUser,
    ...additionalOptions,
  });
