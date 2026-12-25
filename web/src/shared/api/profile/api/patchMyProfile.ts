import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { MutationObserverOptions, mutationOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IUpdateProfile } from '../model/types';

/** Изменяет только переданные поля профиля, включая настройки напоминаний; удобное время заменяет целиком. */
export const patchMyProfile = async (body: IUpdateProfile) => {
  const response = await authApiClient.PATCH('/api/v1/me/profile', { body });

  return handleTanstackApiResponse(response);
};

export const getPatchMyProfileMutationOptions = (
  additionalOptions?: Omit<
    MutationObserverOptions<Awaited<ReturnType<typeof patchMyProfile>>, Error, Parameters<typeof patchMyProfile>[0]>,
    'mutationKey' | 'mutationFn'
  >,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.PatchMyProfile],
    mutationFn: patchMyProfile,
    ...additionalOptions,
  });
