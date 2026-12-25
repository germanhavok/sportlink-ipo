'use client';

import { cn } from '@/shared/lib/cn';
import type { IPluralForms } from '@/shared/lib/plural';
import { IFormField } from '@/shared/ui/form/model/types';
import { FieldSkeleton } from '@/shared/ui/form/ui/FieldSkeleton';
import { Description, Label } from '@heroui/react';
import { useId } from 'react';
import { FieldValues, useController } from 'react-hook-form';
import { NumberStepper } from './NumberStepper';

export interface IFormStepperProps<V extends FieldValues> extends IFormField<V, number> {
  label?: string;
  description?: string;
  min: number;
  max: number;
  step?: number;
  /** Подпись единиц: «человек» или формы для склонения `['человек', 'человека', 'человек']`. */
  unit?: string | IPluralForms;
  className?: string;
}

/** Поле RHF с числом: кнопки «−»/«+», ручной ввод, ограничения `min/max/step`, подпись единиц. */
export const FormStepper = <V extends FieldValues>({
  name,
  control,
  defaultValue,
  disabled,
  shouldUnregister,
  label,
  description,
  min,
  max,
  step = 1,
  unit,
  onFieldChange,
  isLoading = false,
  className,
}: IFormStepperProps<V>) => {
  const { field, fieldState, formState } = useController({ name, control, defaultValue, disabled, shouldUnregister });
  const labelId = useId();
  const descriptionId = useId();
  const errorId = useId();
  const isDisabled = formState.isSubmitting || field.disabled;
  const fieldError = fieldState.isTouched || formState.isSubmitted ? fieldState.error?.message : undefined;
  const describedBy = [description ? descriptionId : null, fieldError ? errorId : null].filter(Boolean).join(' ');

  if (isLoading) {
    return (
      <FieldSkeleton
        variant="stepper"
        label={label}
        hasLabel={Boolean(label)}
        hasDescription={Boolean(description)}
        className={className}
      />
    );
  }

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <Label id={labelId} className="text-body-large">
          {label}
        </Label>
      )}
      <NumberStepper
        inputRef={field.ref}
        value={typeof field.value === 'number' ? field.value : null}
        onChange={(next) => {
          onFieldChange?.(next);
          field.onChange(next);
        }}
        onBlur={field.onBlur}
        min={min}
        max={max}
        step={step}
        unit={unit}
        isDisabled={isDisabled}
        isInvalid={fieldError !== undefined}
        ariaLabelledBy={label ? labelId : undefined}
        ariaLabel={label ? undefined : 'Число'}
        ariaDescribedBy={describedBy || undefined}
      />
      {description && (
        <Description id={descriptionId} className="text-zinc-600">
          {description}
        </Description>
      )}
      {fieldError && (
        <p id={errorId} role="alert" className="text-sm text-foreground-error">
          {fieldError}
        </p>
      )}
    </div>
  );
};
