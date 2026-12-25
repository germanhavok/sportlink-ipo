import { rangesToPresets, TIME_PRESET_HINTS, TIME_PRESET_LABELS, TIME_PRESETS } from '@/entities/profile';
import type { IProfile } from '@/shared/api/profile/model/types';
import { moscowToLocalWeeklyRanges } from '@/shared/lib/weekly-time';
import type { IChoiceOption } from '@/shared/ui/form/model/types';
import type { IProfileFormValues } from './schema';

/** Ответы, уже сохранённые в профиле, — начальные значения знакомства и «Моего профиля». */
export const getProfileFormValues = (profile: IProfile, timeZone?: string): IProfileFormValues => ({
  sportIds: profile.interests.map((interest) => String(interest.sport.id)),
  timePresets: rangesToPresets(moscowToLocalWeeklyRanges(profile.preferredTimeRanges, timeZone)),
  radiusKm: String(profile.searchRadiusKm),
});

/** Чипы «Когда вам удобно?» с подсказкой часов. */
export const getTimePresetOptions = (): IChoiceOption[] =>
  TIME_PRESETS.map((preset) => ({
    value: preset,
    label: TIME_PRESET_LABELS[preset],
    description: TIME_PRESET_HINTS[preset],
  }));
