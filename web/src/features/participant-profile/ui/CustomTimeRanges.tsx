'use client';

import { cn } from '@/shared/lib/cn';
import { ChoiceSelect } from '@/shared/ui/form/ui/ChoiceSelect';
import { ghostButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button, Input, Label, TextField } from '@heroui/react';
import { useId } from 'react';
import { getCustomTimeRangeError, TIME_DAY_OPTIONS, type ICustomTimeRange } from '../model/customTimes';

interface ICustomTimeRangesProps {
  value: ICustomTimeRange[];
  onChange: (value: ICustomTimeRange[]) => void;
  disabled?: boolean;
}

const timeInputClassName = 'min-h-12 w-full min-w-0 text-base';

/** Рендерит выбор дней и точного времени; позволяет добавлять и удалять удобные интервалы. */
export const CustomTimeRanges = ({ value, onChange, disabled = false }: ICustomTimeRangesProps) => {
  const id = useId();
  const updateRange = (rangeId: number, patch: Partial<ICustomTimeRange>) =>
    onChange(value.map((range) => (range.id === rangeId ? { ...range, ...patch } : range)));

  return (
    <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-4">
      <legend className="sr-only">Удобное время</legend>
      {value.map((range, index) => {
        const error = range.from || range.to ? getCustomTimeRangeError(range) : null;
        const errorId = `${id}-${range.id}-error`;
        return (
          <fieldset
            key={range.id}
            disabled={disabled}
            className="flex min-w-0 flex-col gap-3 rounded-(--sl-radius-inner) border border-border p-4"
          >
            <legend className="px-1 text-base font-medium">Интервал {index + 1}</legend>
            <ChoiceSelect
              label="Дни недели"
              options={TIME_DAY_OPTIONS}
              value={range.days}
              isDisabled={disabled}
              onChange={(days) => updateRange(range.id, { days })}
            />
            <div className="grid grid-cols-2 gap-3">
              <TextField
                type="time"
                isRequired
                isDisabled={disabled}
                isInvalid={error !== null}
                aria-describedby={error ? errorId : undefined}
                value={range.from}
                onChange={(from) => updateRange(range.id, { from })}
                className="flex min-w-0 flex-col gap-1.5"
              >
                <Label>С</Label>
                <Input step={60} className={timeInputClassName} />
              </TextField>
              <TextField
                type="time"
                isRequired
                isDisabled={disabled}
                isInvalid={error !== null}
                aria-describedby={error ? errorId : undefined}
                value={range.to}
                onChange={(to) => updateRange(range.id, { to })}
                className="flex min-w-0 flex-col gap-1.5"
              >
                <Label>До</Label>
                <Input step={60} className={timeInputClassName} />
              </TextField>
            </div>
            {error && (
              <p id={errorId} role="status" className="text-base text-(color:--sl-danger)">
                {error}
              </p>
            )}
            {value.length > 1 && (
              <Button
                type="button"
                className={cn(ghostButtonClassName, 'self-start')}
                isDisabled={disabled}
                aria-label={`Удалить интервал ${index + 1}`}
                onPress={() => onChange(value.filter((item) => item.id !== range.id))}
              >
                Удалить интервал
              </Button>
            )}
          </fieldset>
        );
      })}
      <p className="text-base text-muted">
        Для окончания в полночь укажите 00:00. Для времени после полуночи добавьте интервал следующего дня.
      </p>
      <Button
        type="button"
        className={cn(secondaryButtonClassName, 'self-start')}
        isDisabled={disabled}
        onPress={() =>
          onChange([
            ...value,
            { id: Math.max(-1, ...value.map((range) => range.id)) + 1, days: 'daily', from: '', to: '' },
          ])
        }
      >
        Добавить интервал
      </Button>
    </fieldset>
  );
};
