'use client';

import type { IEventWizardValues } from '@/features/event-wizard';
import type { IPluralForms } from '@/shared/lib/plural';
import { NumberStepper } from '@/shared/ui/form/ui/FormStepper';
import { ghostButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Plus, Xmark } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useId } from 'react';
import { Control, useController } from 'react-hook-form';

type INullableNumberField = {
  [K in keyof IEventWizardValues]: IEventWizardValues[K] extends number | null ? K : never;
}[keyof IEventWizardValues];

export interface IOptionalNumberFieldProps {
  control: Control<IEventWizardValues>;
  name: INullableNumberField;
  label: string;
  min: number;
  max: number;
  /** Что подставить по «Задать», если поле было пустым. */
  initial: number;
  unit?: string | IPluralForms;
  /** Подпись пустого значения: «Без ограничения». */
  emptyLabel: string;
}

/**
 * Число, которое можно не задавать (лимит участников, возраст): степпер и «Убрать»,
 * а без значения — подпись и «Задать». Ввод не нужен: всё кнопками.
 */
export const OptionalNumberField = ({
  control,
  name,
  label,
  min,
  max,
  initial,
  unit,
  emptyLabel,
}: IOptionalNumberFieldProps) => {
  const { field, fieldState, formState } = useController({ control, name });
  const labelId = useId();
  const errorId = useId();
  const value = typeof field.value === 'number' ? field.value : null;
  const fieldError = fieldState.isTouched || formState.isSubmitted ? fieldState.error?.message : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <span id={labelId} className="text-body-large">
        {label}
      </span>
      {value === null ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-body-large font-medium text-foreground">{emptyLabel}</span>
          <Button
            type="button"
            aria-label={`Задать: ${label}`}
            className={secondaryButtonClassName}
            onPress={() => {
              field.onChange(initial);
              field.onBlur();
            }}
          >
            <Plus width={18} height={18} aria-hidden="true" />
            Задать
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <NumberStepper
            inputRef={field.ref}
            value={value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            min={min}
            max={max}
            step={1}
            unit={unit}
            isInvalid={fieldError !== undefined}
            ariaLabelledBy={labelId}
            ariaDescribedBy={fieldError ? errorId : undefined}
          />
          <Button
            type="button"
            aria-label={`Убрать: ${label}`}
            className={ghostButtonClassName}
            onPress={() => {
              field.onChange(null);
              field.onBlur();
            }}
          >
            <Xmark width={18} height={18} aria-hidden="true" />
            Убрать
          </Button>
        </div>
      )}
      {fieldError && (
        <p id={errorId} role="alert" className="text-sm text-foreground-error">
          {fieldError}
        </p>
      )}
    </div>
  );
};
