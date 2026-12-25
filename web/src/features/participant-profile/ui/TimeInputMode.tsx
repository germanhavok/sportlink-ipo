'use client';

import type { ITimeInputMode } from '../model/useTimePreferences';

/** Переключает способ выбора местного удобного времени без изменения сохранённых интервалов. */
export const TimeInputMode = ({
  value,
  onChange,
  disabled,
}: {
  value: ITimeInputMode;
  onChange: (value: ITimeInputMode) => void;
  disabled?: boolean;
}) => (
  <div className="flex gap-2" role="group" aria-label="Способ выбора времени">
    {(['presets', 'exact'] as const).map((mode) => (
      <button
        key={mode}
        type="button"
        aria-pressed={value === mode}
        disabled={disabled}
        onClick={() => onChange(mode)}
        className="rounded-xl border border-zinc-300 px-3 py-2 aria-pressed:border-accent aria-pressed:text-accent disabled:opacity-50"
      >
        {mode === 'presets' ? 'Пресеты' : 'Точные интервалы'}
      </button>
    ))}
  </div>
);
