import { rangesToPresets } from '@/entities/profile';
import { getApiErrorMessage } from '@/shared/api/errors';
import type { IWeeklyTimeRange } from '@/shared/api/profile/model/types';
import { moscowToLocalWeeklyRanges } from '@/shared/lib/weekly-time';
import { useState } from 'react';
import { customTimesToRanges, getCustomTimeValues } from './customTimes';
import { buildTimesUpdate } from './requests';

export type ITimeInputMode = 'presets' | 'exact';

/** Согласует местные пресеты и точные интервалы при переключении способа ввода, сохраняя диапазоны вне пресетов. */
export const useTimePreferences = (
  savedRanges: readonly IWeeklyTimeRange[],
  getPresets: () => readonly string[],
  setPresets: (values: string[]) => void,
  initialMode: ITimeInputMode = 'presets',
) => {
  const [mode, setMode] = useState(initialMode);
  const [baseRanges, setBaseRanges] = useState(savedRanges);
  const [customTimes, setCustomTimes] = useState(() => getCustomTimeValues(savedRanges));
  const [error, setError] = useState<string | null>(null);
  const getRanges = (presets = getPresets()): IWeeklyTimeRange[] =>
    mode === 'exact' ? customTimesToRanges(customTimes) : buildTimesUpdate(baseRanges, presets).preferredTimeRanges!;

  const changeMode = (nextMode: ITimeInputMode) => {
    if (mode === nextMode) return;
    try {
      const ranges = getRanges();
      setBaseRanges(ranges);
      setCustomTimes(getCustomTimeValues(ranges));
      setPresets(rangesToPresets(moscowToLocalWeeklyRanges(ranges)));
      setMode(nextMode);
      setError(null);
    } catch (cause) {
      setError(getApiErrorMessage(cause, 'Проверьте интервалы времени.'));
    }
  };

  return { mode, changeMode, customTimes, setCustomTimes, getRanges, error };
};
