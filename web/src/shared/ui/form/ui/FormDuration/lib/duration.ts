export interface IDurationPreset {
  minutes: number;
  label: string;
}

export const DURATION_PRESETS: readonly IDurationPreset[] = [
  { minutes: 30, label: '30 мин' },
  { minutes: 60, label: '1 ч' },
  { minutes: 90, label: '1,5 ч' },
  { minutes: 120, label: '2 ч' },
  { minutes: 180, label: '3 ч' },
];

export const CUSTOM_DURATION_KEY = 'custom';
export const CUSTOM_DURATION_RANGE = { min: 15, max: 24 * 60, step: 15 } as const;

export const isPresetDuration = (minutes: number | null | undefined): boolean =>
  DURATION_PRESETS.some((preset) => preset.minutes === minutes);

/** Ключ выбранного чипа: минуты пресета или «Другое» — когда значение вне пресетов либо «Другое» выбрано явно. */
export const getDurationChipKey = (minutes: number | null | undefined, customSelected: boolean): string | null => {
  if (customSelected || (minutes != null && !isPresetDuration(minutes))) {
    return CUSTOM_DURATION_KEY;
  }
  return minutes == null ? null : String(minutes);
};

/** Длительность текстом: 45 → «45 мин», 90 → «1 ч 30 мин», 120 → «2 ч». */
export const formatDurationRu = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) {
    return `${rest} мин`;
  }
  return rest === 0 ? `${hours} ч` : `${hours} ч ${rest} мин`;
};
