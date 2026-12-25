'use client';

import { IFormField } from '@/shared/ui/form/model/types';
import { ChoiceSelect } from '@/shared/ui/form/ui/ChoiceSelect';
import { FieldValues, useController } from 'react-hook-form';

export interface IFormSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface IFormSelectFieldProps<V extends FieldValues> extends IFormField<V, string> {
  label?: string;
  placeholder?: string;
  description?: string;
  options: IFormSelectOption[];
  /** Поле закреплено справочником: недоступно для правки, но значение остаётся в форме (в отличие от `disabled`). */
  isLocked?: boolean;
  className?: string;
}

/** Выпадающий список HeroUI для RHF: значение — строка `value` варианта, ошибка видна после попытки отправки. */
export const FormSelectField = <V extends FieldValues>({
  name,
  control,
  defaultValue,
  disabled,
  shouldUnregister,
  label,
  placeholder,
  description,
  options,
  onFieldChange,
  isLocked = false,
  className,
}: IFormSelectFieldProps<V>) => {
  const { field, fieldState, formState } = useController({ name, control, defaultValue, disabled, shouldUnregister });
  const fieldError = fieldState.isTouched || formState.isSubmitted ? fieldState.error?.message : undefined;

  return (
    <ChoiceSelect
      name={field.name}
      label={label}
      placeholder={placeholder}
      description={description}
      error={fieldError}
      isDisabled={formState.isSubmitting || field.disabled || isLocked}
      triggerRef={field.ref}
      options={options.map(({ disabled: isDisabled, ...option }) => ({ ...option, isDisabled }))}
      value={field.value || null}
      onChange={(value) => {
        field.onChange(value);
        onFieldChange?.(value);
      }}
      onBlur={field.onBlur}
      className={className}
    />
  );
};
