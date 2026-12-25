'use client';

import { cn } from '@/shared/lib/cn';
import { IFormField } from '@/shared/ui/form/model/types';
import { FieldSkeleton } from '@/shared/ui/form/ui/FieldSkeleton';
import { Description, FieldError, Label, TextArea, TextField } from '@heroui/react';
import { FieldValues, useController } from 'react-hook-form';

export interface IFormTextAreaInputProps<V extends FieldValues> extends IFormField<V, string> {
  label?: string;
  placeholder?: string;
  /** Постоянная подсказка под полем. */
  description?: string;
  rows?: number;
  className?: string;
}

export const FormTextAreaInput = <V extends FieldValues>({
  name,
  control,
  defaultValue,
  disabled,
  shouldUnregister,
  label,
  placeholder,
  description,
  rows = 5,
  onFieldChange,
  isLoading = false,
  className,
}: IFormTextAreaInputProps<V>) => {
  const { field, fieldState, formState } = useController({ name, control, defaultValue, disabled, shouldUnregister });
  const isDisabled = formState.isSubmitting || field.disabled;
  const fieldError = fieldState.isTouched || formState.isSubmitted ? fieldState.error?.message : undefined;

  if (isLoading) {
    return (
      <FieldSkeleton
        variant="textarea"
        label={label}
        hasLabel={Boolean(label)}
        hasDescription={Boolean(description)}
        className={className}
      />
    );
  }

  return (
    <TextField
      className={cn('flex flex-col gap-1.5', className)}
      isInvalid={fieldError !== undefined}
      isDisabled={isDisabled}
      validationBehavior="aria"
      name={field.name}
      value={field.value ?? ''}
      onChange={(value) => {
        onFieldChange?.(value);
        field.onChange(value);
      }}
      onBlur={field.onBlur}
    >
      {label && <Label>{label}</Label>}
      <TextArea ref={field.ref} placeholder={placeholder} rows={rows} />
      {description && <Description>{description}</Description>}
      <FieldError>{fieldError}</FieldError>
    </TextField>
  );
};
