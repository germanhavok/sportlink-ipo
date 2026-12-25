'use client';

import { cn } from '@/shared/lib/cn';
import { IChoiceOption } from '@/shared/ui/form/model/types';
import { FieldSkeleton } from '@/shared/ui/form/ui/FieldSkeleton';
import { Description, FieldError, Label, ListBox, Select } from '@heroui/react';
import { Ref } from 'react';
import { Text } from 'react-aria-components';

export interface IChoiceSelectProps {
  options: IChoiceOption[];
  /** `value` выбранного варианта или `null`, если ничего не выбрано. */
  value: string | null;
  onChange: (value: string) => void;
  onBlur?: () => void;
  label?: string;
  placeholder?: string;
  description?: string;
  /** Текст ошибки: делает поле невалидным и показывается под ним. */
  error?: string;
  isDisabled?: boolean;
  name?: string;
  triggerRef?: Ref<HTMLButtonElement>;
  className?: string;
  /** Варианты или значение ещё грузятся: вместо поля показывается скелетон. */
  isLoading?: boolean;
}

/** Выпадающий список HeroUI без привязки к форме: значение и обработчики приходят снаружи. */
export const ChoiceSelect = ({
  options,
  value,
  onChange,
  onBlur,
  label,
  placeholder = 'Выберите вариант',
  description,
  error,
  isDisabled,
  name,
  triggerRef,
  className,
  isLoading = false,
}: IChoiceSelectProps) => {
  const selectedOption = options.find((option) => option.value === value);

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
    <Select
      className={cn('flex flex-col gap-1.5', className)}
      isInvalid={error !== undefined}
      isDisabled={isDisabled}
      validationBehavior="aria"
      name={name}
      placeholder={placeholder}
      value={selectedOption ? selectedOption.value : null}
      onChange={(key) => {
        if (key !== null) onChange(String(key));
      }}
      onBlur={onBlur}
    >
      {label && <Label>{label}</Label>}
      <Select.Trigger
        ref={triggerRef}
        className={cn(
          'min-h-11 w-full border-2',
          // Рамка как у чипов и сегментов; переменные, а не border-color, чтобы hover/focus/invalid HeroUI продолжали работать
          '[--field-border-hover:var(--color-foreground)] [--field-border:var(--color-zinc-500)]',
        )}
      >
        <Select.Value className="text-base">
          {({ isPlaceholder }) =>
            isPlaceholder || !selectedOption ? (
              placeholder
            ) : (
              <span className="min-w-0 wrap-break-word">{selectedOption.label}</span>
            )
          }
        </Select.Value>
        <Select.Indicator />
      </Select.Trigger>
      {description && <Description>{description}</Description>}
      <FieldError>{error}</FieldError>
      <Select.Popover>
        <ListBox>
          {options.map((option) => (
            <ListBox.Item
              key={option.value}
              id={option.value}
              textValue={option.label}
              isDisabled={option.isDisabled}
              className="min-h-11 gap-3 py-2 text-base"
            >
              <Text slot="label" className="wrap-break-word">
                {option.label}
              </Text>
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
};
