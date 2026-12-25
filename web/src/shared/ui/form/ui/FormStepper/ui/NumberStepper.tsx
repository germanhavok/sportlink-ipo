'use client';

import { cn } from '@/shared/lib/cn';
import { pluralRu, type IPluralForms } from '@/shared/lib/plural';
import { Minus, Plus } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useState, type Ref } from 'react';
import { canStepDown, canStepUp, normalizeStepperValue, parseStepperText, stepStepperValue } from '../lib/stepper';

export interface INumberStepperProps {
  value: number | null;
  onChange(value: number): void;
  onBlur?(): void;
  min: number;
  max: number;
  step: number;
  /** Подпись единиц: строка или три формы для склонения («человек», «человека», «человек»). */
  unit?: string | IPluralForms;
  isDisabled?: boolean;
  isInvalid?: boolean;
  /** Что читает экранный диктор для поля, если рядом нет видимой подписи. */
  ariaLabel?: string;
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  inputRef?: Ref<HTMLInputElement>;
  className?: string;
}

/** Число с кнопками «−» и «+» и ручным вводом; ручной ввод применяется по Enter или уходу из поля. */
export const NumberStepper = ({
  value,
  onChange,
  onBlur,
  min,
  max,
  step,
  unit,
  isDisabled,
  isInvalid,
  ariaLabel,
  ariaLabelledBy,
  ariaDescribedBy,
  inputRef,
  className,
}: INumberStepperProps) => {
  const range = { min, max, step };
  const [draft, setDraft] = useState<string | null>(null);
  const unitLabel = typeof unit === 'string' ? unit : unit && value !== null ? pluralRu(value, unit) : undefined;

  const commitDraft = () => {
    if (draft === null) {
      return;
    }
    const parsed = parseStepperText(draft);
    setDraft(null);
    if (parsed !== null) {
      onChange(normalizeStepperValue(parsed, range));
    }
  };

  const applyStep = (direction: 1 | -1) => {
    setDraft(null);
    if (direction === 1 ? !canStepUp(value, range) : !canStepDown(value, range)) {
      return;
    }
    onChange(stepStepperValue(value, direction, range));
  };

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <Button
        isIconOnly
        variant="secondary"
        aria-label="Меньше"
        className="size-11 min-w-11 shrink-0 aria-disabled:opacity-50"
        isDisabled={isDisabled}
        aria-disabled={!canStepDown(value, range) || undefined}
        onPress={() => applyStep(-1)}
      >
        <Minus aria-hidden />
      </Button>
      <input
        ref={inputRef}
        type="text"
        inputMode={Number.isInteger(step) && Number.isInteger(min) ? 'numeric' : 'decimal'}
        role="spinbutton"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value ?? undefined}
        aria-valuetext={value !== null && unitLabel ? `${value} ${unitLabel}` : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        aria-invalid={isInvalid || undefined}
        disabled={isDisabled}
        value={draft ?? (value === null ? '' : String(value).replace('.', ','))}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          commitDraft();
          onBlur?.();
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            // Первый Enter применяет набранное, следующий отправляет форму как обычно.
            if (draft !== null) {
              event.preventDefault();
              commitDraft();
            }
          } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault();
            applyStep(event.key === 'ArrowUp' ? 1 : -1);
          }
        }}
        className={cn(
          'h-11 w-20 rounded-xl border bg-background px-3 text-center text-body-large font-medium tabular-nums text-foreground',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-50',
          isInvalid ? 'border-foreground-error' : 'border-zinc-300',
        )}
      />
      <Button
        isIconOnly
        variant="secondary"
        aria-label="Больше"
        className="size-11 min-w-11 shrink-0 aria-disabled:opacity-50"
        isDisabled={isDisabled}
        aria-disabled={!canStepUp(value, range) || undefined}
        onPress={() => applyStep(1)}
      >
        <Plus aria-hidden />
      </Button>
      {unitLabel && <span className="text-body-large text-zinc-600">{unitLabel}</span>}
    </div>
  );
};
