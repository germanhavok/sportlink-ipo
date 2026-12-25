'use client';

import { cn } from '@/shared/lib/cn';
import { IFormField } from '@/shared/ui/form/model/types';
import { FieldSkeleton } from '@/shared/ui/form/ui/FieldSkeleton';
import { Eye, EyeClosed } from '@gravity-ui/icons';
import { Description, FieldError, InputGroup, Label, TextField } from '@heroui/react';
import { useState } from 'react';
import { FieldValues, useController } from 'react-hook-form';

export interface IPasswordInputProps<V extends FieldValues> extends IFormField<V, string> {
  label?: string;
  placeholder?: string;
  /** Постоянная подсказка под полем (требования к паролю). */
  description?: string;
  /** `current-password` для входа, `new-password` для регистрации — помогает менеджерам паролей. */
  autoComplete?: 'current-password' | 'new-password';
  className?: string;
}

export const FormPasswordInput = <V extends FieldValues>({
  name,
  control,
  defaultValue,
  disabled,
  shouldUnregister,
  label,
  placeholder,
  description,
  autoComplete = 'current-password',
  onFieldChange,
  isLoading = false,
  className,
}: IPasswordInputProps<V>) => {
  const { field, fieldState, formState } = useController({ name, control, defaultValue, disabled, shouldUnregister });
  const isDisabled = formState.isSubmitting || field.disabled;
  // После попытки отправки показываем ошибки и у полей, которых пользователь ещё не касался
  const fieldError = fieldState.isTouched || formState.isSubmitted ? fieldState.error?.message : undefined;
  const [isVisible, setIsVisible] = useState(false);

  if (isLoading) {
    return (
      <FieldSkeleton
        variant="input"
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
      <InputGroup>
        <InputGroup.Input
          ref={field.ref}
          type={isVisible ? 'text' : 'password'}
          autoComplete={autoComplete}
          placeholder={placeholder}
        />
        <InputGroup.Suffix>
          <button
            type="button"
            className="inline-flex items-center justify-center text-zinc-400 transition-colors data-[has-value=true]:text-foreground"
            data-has-value={Boolean(field.value)}
            onClick={() => setIsVisible((prev) => !prev)}
            aria-label={isVisible ? 'Скрыть пароль' : 'Показать пароль'}
          >
            {isVisible ? <EyeClosed width={20} height={20} /> : <Eye width={20} height={20} />}
          </button>
        </InputGroup.Suffix>
      </InputGroup>
      {description && <Description>{description}</Description>}
      <FieldError>{fieldError}</FieldError>
    </TextField>
  );
};
