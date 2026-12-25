'use client';

import { cn } from '@/shared/lib/cn';
import { IFormField } from '@/shared/ui/form/model/types';
import { FieldSkeleton } from '@/shared/ui/form/ui/FieldSkeleton';
import { Description, FieldError, Label, Switch } from '@heroui/react';
import { useEffect, useRef } from 'react';
import { FieldValues, useController } from 'react-hook-form';

export interface IFormToggleProps<V extends FieldValues> extends IFormField<V, boolean> {
  label: string;
  description?: string;
  /**
   * `switch` — строка во всю ширину: подпись слева, переключатель справа, пояснение под ней (по умолчанию).
   * `chip` — компактная «пилюля» для панелей фильтров; пояснение остаётся только для скринридера.
   */
  variant?: 'switch' | 'chip';
  className?: string;
}

/** Рендерит переключатель RHF: вся строка с подписью нажимается, пояснение связано с полем через aria-describedby. */
export const FormToggle = <V extends FieldValues>({
  name,
  control,
  defaultValue,
  disabled,
  shouldUnregister,
  label,
  description,
  variant = 'switch',
  onFieldChange,
  isLoading = false,
  className,
}: IFormToggleProps<V>) => {
  const { field, fieldState, formState } = useController({ name, control, defaultValue, disabled, shouldUnregister });
  const isDisabled = formState.isSubmitting || field.disabled;
  const fieldError = fieldState.isTouched || formState.isSubmitted ? fieldState.error?.message : undefined;
  const isChip = variant === 'chip';
  const inputRef = useRef<HTMLInputElement>(null);
  const registerRef = field.ref;

  // SwitchField принимает только объектный inputRef, а RHF — колбэк: отдаём ему input для фокуса на ошибке.
  // isLoading в deps: пока показан скелетон, input не смонтирован, поэтому ref регистрируем заново после загрузки.
  useEffect(() => {
    registerRef(inputRef.current);
  }, [registerRef, isLoading]);

  if (isLoading) {
    return <FieldSkeleton variant="toggle" label={label} hasLabel={false} className={className} />;
  }

  return (
    <Switch
      size={isChip ? 'sm' : 'lg'}
      className={cn(
        // relative: у «пилюли» пояснение sr-only (absolute) и не должно вылезать за пределы поля
        isChip ? 'group relative' : 'w-full gap-1',
        '[--focus:var(--color-accent)] [--switch-control-bg-checked-hover:var(--color-accent-hover)] [--switch-control-bg-checked:var(--color-accent)] [--switch-control-bg:var(--color-zinc-500)]',
        className,
      )}
      isInvalid={fieldError !== undefined}
      isDisabled={isDisabled}
      validationBehavior="aria"
      name={field.name}
      inputRef={inputRef}
      isSelected={field.value ?? false}
      onChange={(isSelected) => {
        onFieldChange?.(isSelected);
        field.onChange(isSelected);
      }}
      onBlur={field.onBlur}
    >
      <Switch.Content
        className={
          isChip
            ? cn(
                'flex min-h-12 w-full items-center justify-between gap-3 rounded-full ps-4 pe-3',
                'motion-safe:transition-colors motion-safe:duration-200 motion-safe:ease-in-out',
                'group-data-hovered:bg-surface-secondary',
                'group-data-focus-visible:outline-solid group-data-focus-visible:outline-(length:--sl-focus-width) group-data-focus-visible:outline-offset-(--sl-focus-offset) group-data-focus-visible:outline-focus',
              )
            : 'flex min-h-11 w-full justify-between gap-4 py-2'
        }
      >
        <Label
          elementType="span"
          isInvalid={fieldError !== undefined}
          className={isChip ? 'min-w-0 text-base font-medium' : 'min-w-0 flex-1 text-base font-medium wrap-break-word'}
        >
          {label}
        </Label>
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
      </Switch.Content>
      {description && <Description className={isChip ? 'sr-only' : 'ps-0'}>{description}</Description>}
      {/* Внутри Switch HeroUI красит ошибку в text-muted и снимает отступ — возвращаем вид остальных полей */}
      <FieldError className="px-1 text-danger">{fieldError}</FieldError>
    </Switch>
  );
};
