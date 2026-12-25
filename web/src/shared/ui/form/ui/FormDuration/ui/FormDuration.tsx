'use client';

import { cn } from '@/shared/lib/cn';
import { IFormField } from '@/shared/ui/form/model/types';
import { FieldSkeleton } from '@/shared/ui/form/ui/FieldSkeleton';
import { NumberStepper } from '@/shared/ui/form/ui/FormStepper/ui/NumberStepper';
import { Description, Label, ToggleButton, ToggleButtonGroup } from '@heroui/react';
import { useId, useState } from 'react';
import { FieldValues, useController } from 'react-hook-form';
import { CUSTOM_DURATION_KEY, CUSTOM_DURATION_RANGE, DURATION_PRESETS, getDurationChipKey } from '../lib/duration';

export interface IFormDurationProps<V extends FieldValues> extends IFormField<V, number, number | null> {
  label?: string;
  description?: string;
  className?: string;
}

/** Поле RHF «Сколько длится»: чипы «30 мин … 3 ч» и «Другое» с вводом минут; значение — минуты. */
export const FormDuration = <V extends FieldValues>({
  name,
  control,
  defaultValue,
  disabled,
  shouldUnregister,
  label,
  description,
  onFieldChange,
  isLoading = false,
  className,
}: IFormDurationProps<V>) => {
  const { field, fieldState, formState } = useController({ name, control, defaultValue, disabled, shouldUnregister });
  // Значение, при котором выбрано «Другое»; внешний сброс формы меняет значение и возвращает чипы к обычному виду.
  const [customFor, setCustomFor] = useState<number | null | undefined>(undefined);
  const labelId = useId();
  const descriptionId = useId();
  const errorId = useId();
  const isDisabled = formState.isSubmitting || field.disabled;
  const fieldError = fieldState.isTouched || formState.isSubmitted ? fieldState.error?.message : undefined;
  const minutes = typeof field.value === 'number' ? field.value : null;
  const selectedKey = getDurationChipKey(minutes, customFor !== undefined && customFor === minutes);
  const describedBy = [description ? descriptionId : null, fieldError ? errorId : null].filter(Boolean).join(' ');

  const commit = (next: number, keepCustom = false) => {
    setCustomFor(keepCustom ? next : undefined);
    onFieldChange?.(next);
    field.onChange(next);
  };

  if (isLoading) {
    return (
      <FieldSkeleton
        variant="chips"
        label={label}
        hasLabel={Boolean(label)}
        hasDescription={Boolean(description)}
        count={6}
        className={className}
      />
    );
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {label && (
        <Label id={labelId} className="text-body-large">
          {label}
        </Label>
      )}
      <ToggleButtonGroup
        isDetached
        selectionMode="single"
        disallowEmptySelection
        aria-labelledby={label ? labelId : undefined}
        aria-label={label ? undefined : 'Длительность'}
        aria-describedby={describedBy || undefined}
        isDisabled={isDisabled}
        selectedKeys={selectedKey ? [selectedKey] : []}
        onSelectionChange={(keys) => {
          const [key] = [...keys];
          if (key === undefined) {
            return;
          }
          if (key === CUSTOM_DURATION_KEY) {
            commit(minutes ?? CUSTOM_DURATION_RANGE.min * 4, true);
            return;
          }
          commit(Number(key));
        }}
        className="flex-wrap"
      >
        {DURATION_PRESETS.map((preset, index) => (
          <ToggleButton
            key={preset.minutes}
            ref={index === 0 && selectedKey !== CUSTOM_DURATION_KEY ? field.ref : undefined}
            id={String(preset.minutes)}
            className="min-h-11 px-4 text-body-large"
          >
            {preset.label}
          </ToggleButton>
        ))}
        <ToggleButton id={CUSTOM_DURATION_KEY} className="min-h-11 px-4 text-body-large">
          Другое
        </ToggleButton>
      </ToggleButtonGroup>
      {selectedKey === CUSTOM_DURATION_KEY && (
        <NumberStepper
          value={minutes}
          onChange={(next) => commit(next, true)}
          onBlur={field.onBlur}
          inputRef={field.ref}
          {...CUSTOM_DURATION_RANGE}
          unit="мин"
          isDisabled={isDisabled}
          isInvalid={fieldError !== undefined}
          ariaLabel="Длительность в минутах"
          ariaDescribedBy={describedBy || undefined}
        />
      )}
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
