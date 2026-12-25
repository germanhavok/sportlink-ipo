import { getDeleteMySportMutationOptions } from '@/shared/api/profile/api/deleteMySport';
import { getMyProfileQueryOptions } from '@/shared/api/profile/api/getMyProfile';
import { getPatchMyProfileMutationOptions } from '@/shared/api/profile/api/patchMyProfile';
import { getPutMySportMutationOptions } from '@/shared/api/profile/api/putMySport';
import { mergeProfilePatch } from '@/shared/api/profile/model/mergeProfilePatch';
import type { IUpdateProfile, IUpsertSportInterest } from '@/shared/api/profile/model/types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getSportsChanges } from './requests';

/**
 * Сохраняет профиль по частям. PATCH отменяет прежние GET, обновляет только изменённые поля
 * и перечитывает профиль, не затирая параллельно сохранённые настройки.
 * После изменения интересов тоже перезапрашивает профиль: `missingSteps` и `completeness` считает сервер.
 */
export const useProfileMutations = () => {
  const queryClient = useQueryClient();
  const profileQueryKey = getMyProfileQueryOptions().queryKey;
  const refreshProfile = () => queryClient.invalidateQueries({ queryKey: profileQueryKey });

  const patchProfile = useMutation(
    getPatchMyProfileMutationOptions({
      onMutate: () => queryClient.cancelQueries({ queryKey: profileQueryKey }),
      onSuccess: async (profile, patch) => {
        await queryClient.cancelQueries({ queryKey: profileQueryKey });
        queryClient.setQueryData(profileQueryKey, (current) => mergeProfilePatch(current, profile, patch));
        await refreshProfile();
      },
    }),
  );
  const putSport = useMutation(getPutMySportMutationOptions());
  const removeSport = useMutation(getDeleteMySportMutationOptions());

  /** Приводит интересы к выбранным видам спорта: добавляет новые, убирает снятые. */
  const saveSports = async (currentIds: readonly number[], selectedIds: readonly number[]) => {
    const { toAdd, toRemove } = getSportsChanges(currentIds, selectedIds);
    try {
      // allSettled: часть запросов может пройти — профиль надо перечитать в любом случае.
      const results = await Promise.allSettled([
        ...toAdd.map((sportId) => putSport.mutateAsync({ sportId })),
        ...toRemove.map((sportId) => removeSport.mutateAsync(sportId)),
      ]);
      const failed = results.find((result) => result.status === 'rejected');
      if (failed) {
        throw failed.reason;
      }
    } finally {
      await refreshProfile();
    }
  };

  const saveInterest = async (sportId: number, body: IUpsertSportInterest) => {
    await putSport.mutateAsync({ sportId, body });
    await refreshProfile();
  };

  const deleteInterest = async (sportId: number) => {
    await removeSport.mutateAsync(sportId);
    await refreshProfile();
  };

  const updateProfile = (body: IUpdateProfile) => patchProfile.mutateAsync(body);

  return { saveSports, saveInterest, deleteInterest, updateProfile };
};
