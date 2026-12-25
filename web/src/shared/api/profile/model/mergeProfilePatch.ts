import type { IProfile, IUpdateProfile } from './types';

/** Применяет только изменённые PATCH поля из ответа, не затирая параллельно сохранённые настройки. */
export const mergeProfilePatch = (
  current: IProfile | undefined,
  saved: IProfile,
  patch: IUpdateProfile,
): IProfile | undefined => {
  if (!current) return current;
  const updated = { ...current, completeness: saved.completeness, missingSteps: saved.missingSteps };
  for (const field of Object.keys(patch) as (keyof IUpdateProfile)[]) {
    if (patch[field] !== undefined) Object.assign(updated, { [field]: saved[field] });
  }
  if (patch.onboardingCompleted !== undefined) updated.onboardingCompletedAt = saved.onboardingCompletedAt;
  return updated;
};
