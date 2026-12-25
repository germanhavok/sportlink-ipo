'use client';

import { cn } from '@/shared/lib/cn';
import { IFormField } from '@/shared/ui/form/model/types';
import { FieldSkeleton } from '@/shared/ui/form/ui/FieldSkeleton';
import { Description, FieldError, Input, Label, TextField } from '@heroui/react';
import { HTMLInputTypeAttribute } from 'react';
import { FieldValues, useController } from 'react-hook-form';

export interface IFormTextInputProps<V extends FieldValues> extends IFormField<V, string> {
  label?: string;
  placeholder?: string;
  description?: string;
  type?: Extract<HTMLInputTypeAttribute, 'text' | 'email' | 'tel' | 'url' | 'search' | 'datetime-local'>;
  inputMode?: 'numeric' | 'decimal';
  step?: string | number;
  autoComplete?: string;
  /** Поле закреплено справочником: недоступно для правки, но значение остаётся в форме (в отличие от `disabled`). */
  isLocked?: boolean;
  className?: string;
}

/** Рендерит поле RHF с постоянной подсказкой, выбором мобильной клавиатуры и ошибками после попытки отправки. */
export const FormTextInput = <V extends FieldValues>({
  name,
  control,
  defaultValue,
  disabled,
  shouldUnregister,
  label,
  placeholder,
  description,
  type = 'text',
  inputMode,
  step,
  autoComplete,
  onFieldChange,
  isLocked = false,
  isLoading = false,
  className,
}: IFormTextInputProps<V>) => {
  const { field, fieldState, formState } = useController({ name, control, defaultValue, disabled, shouldUnregister });
  const isDisabled = formState.isSubmitting || field.disabled || isLocked;
  const fieldError = fieldState.isTouched || formState.isSubmitted ? fieldState.error?.message : undefined;

  if (isLoading) {
    return (
      <FieldSkeleton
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
      type={type}
      inputMode={inputMode}
      autoComplete={autoComplete}
      value={field.value ?? ''}
      onChange={(value) => {
        onFieldChange?.(value);
        field.onChange(value);
      }}
      onBlur={field.onBlur}
    >
      {label && <Label>{label}</Label>}
      <Input ref={field.ref} placeholder={placeholder} step={step} />
      {description && <Description>{description}</Description>}
      <FieldError>{fieldError}</FieldError>
    </TextField>
  );
};
