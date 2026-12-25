import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { MutationObserverOptions, mutationOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IUpdateOrganizationRequest } from '../model/types';

/**
 * Обновляет профиль своей организации. В статусе `rejected` бэкенд возвращает заявку в `pending`
 * (повторная подача), в `pending`/`approved` статус не меняется.
 */
export const patchMyOrganization = async (body: IUpdateOrganizationRequest) => {
  const response = await authApiClient.PATCH('/api/v1/organizations/me', { body });

  return handleTanstackApiResponse(response);
};

export const getPatchMyOrganizationMutationOptions = (
  additionalOptions?: Omit<
    MutationObserverOptions<
      Awaited<ReturnType<typeof patchMyOrganization>>,
      Error,
      Parameters<typeof patchMyOrganization>[0]
    >,
    'mutationKey' | 'mutationFn'
  >,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.PatchMyOrganization],
    mutationFn: patchMyOrganization,
    ...additionalOptions,
  });
