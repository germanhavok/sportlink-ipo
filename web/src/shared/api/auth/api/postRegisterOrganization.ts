import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { MutationObserverOptions, mutationOptions } from '@tanstack/react-query';
import { authApiClientNoAuth } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IRegisterOrganizationRequest } from '../model/types';

export const postRegisterOrganization = async (body: IRegisterOrganizationRequest) => {
  const response = await authApiClientNoAuth.POST('/api/v1/register/organization', { body });

  return handleTanstackApiResponse(response);
};

export const getPostRegisterOrganizationMutationOptions = (
  additionalOptions?: Omit<
    MutationObserverOptions<
      Awaited<ReturnType<typeof postRegisterOrganization>>,
      Error,
      Parameters<typeof postRegisterOrganization>[0]
    >,
    'mutationKey' | 'mutationFn'
  >,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.PostRegisterOrganization],
    mutationFn: postRegisterOrganization,
    ...additionalOptions,
  });
