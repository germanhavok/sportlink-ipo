'use client';

import { cn } from '@/shared/lib/cn';
import { IChoiceOption, IFormField } from '@/shared/ui/form/model/types';
import { FieldSkeleton } from '@/shared/ui/form/ui/FieldSkeleton';
import { focusRingClassName } from '@/shared/ui/styles/buttonClassNames';
import { Xmark } from '@gravity-ui/icons';
import { Description, EmptyState, FieldError, Label, ListBox, SearchField, Select, useFilter } from '@heroui/react';
import { useRef } from 'react';
import { Autocomplete, Text } from 'react-aria-components';
import { FieldValues, useController } from 'react-hook-form';

/** С какого числа вариантов в списке появляется поиск, если `searchable` не задан явно. */
export const FORM_SELECT_SEARCH_THRESHOLD = 8;

export interface IFormSelectProps<V extends FieldValues> extends IFormField<V, string | null> {
  options: IChoiceOption[];
  label?: string;
  placeholder?: string;
  /** Постоянная подсказка под полем. */
  description?: string;
  /** Поле поиска над списком. По умолчанию включено, когда вариантов больше `FORM_SELECT_SEARCH_THRESHOLD`. */
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Кнопка «Очистить» записывает в поле `null` — схема должна это допускать. */
  isClearable?: boolean;
  className?: string;
  /** Дополнительные классы кнопки списка, например `min-h-13`, чтобы выровнять по соседним полям. */
  triggerClassName?: string;
  /** Подпись остаётся для скринридера, но не видна — когда выбранное значение говорит само за себя. */
  hideLabel?: boolean;
}

/** Выпадающий список для RHF: значение — `value` выбранного варианта или `null`, для длинных списков — поиск. */
export const FormSelect = <V extends FieldValues>({
  name,
  control,
  defaultValue,
  disabled,
  shouldUnregister,
  options,
  label,
  placeholder = 'Выберите вариант',
  description,
  searchable = options.length > FORM_SELECT_SEARCH_THRESHOLD,
  searchPlaceholder = 'Найти в списке',
  isClearable = false,
  onFieldChange,
  className,
  triggerClassName,
  hideLabel = false,
  isLoading = false,
}: IFormSelectProps<V>) => {
  const { field, fieldState, formState } = useController({ name, control, defaultValue, disabled, shouldUnregister });
  const isDisabled = formState.isSubmitting || field.disabled;
  const fieldError = fieldState.isTouched || formState.isSubmitted ? fieldState.error?.message : undefined;
  const { contains } = useFilter({ sensitivity: 'base' });
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const value: string | null = field.value ?? null;
  const selectedOption = options.find((option) => option.value === value);
  const showClear = isClearable && selectedOption !== undefined;

  const handleChange = (nextValue: string | null) => {
    onFieldChange?.(nextValue);
    field.onChange(nextValue);
  };

  const handleClear = () => {
    handleChange(null);
    field.onBlur();
    // Кнопка исчезает после очистки — возвращаем фокус на поле, чтобы он не терялся
    triggerRef.current?.focus();
  };

  const list = (
    <ListBox
      className={cn(searchable && 'min-h-0 flex-1 overflow-y-auto')}
      renderEmptyState={() => <EmptyState className="px-3 py-4 text-base">Ничего не нашлось</EmptyState>}
    >
      {options.map((option) => (
        <ListBox.Item
          key={option.value}
          id={option.value}
          textValue={option.label}
          isDisabled={option.isDisabled}
          className="min-h-12 gap-3 py-2 text-base"
        >
          {option.icon && (
            <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center text-zinc-600">
              {option.icon}
            </span>
          )}
          <span className="flex min-w-0 flex-col">
            <Text slot="label" className="wrap-break-word">
              {option.label}
            </Text>
            {option.description && <Description>{option.description}</Description>}
          </span>
          <ListBox.ItemIndicator />
        </ListBox.Item>
      ))}
    </ListBox>
  );

  if (isLoading) {
    return (
      <FieldSkeleton
        label={label}
        hasLabel={Boolean(label) && !hideLabel}
        hasDescription={Boolean(description)}
        className={className}
      />
    );
  }

  return (
    <Select
      className={cn('flex flex-col gap-1.5', className)}
      isInvalid={fieldError !== undefined}
      isDisabled={isDisabled}
      validationBehavior="aria"
      name={field.name}
      placeholder={placeholder}
      value={selectedOption ? selectedOption.value : null}
      onChange={(key) => handleChange(key === null ? null : String(key))}
      onBlur={field.onBlur}
    >
      {label && <Label className={cn(hideLabel && 'sr-only')}>{label}</Label>}
      <div className="relative">
        <Select.Trigger
          ref={(element) => {
            field.ref(element);
            triggerRef.current = element;
          }}
          className={cn(
            // items-center: у HeroUI триггер inline-flex без выравнивания, и в поле выше 44px текст прилипал к верху
            'min-h-12 w-full items-center border-2',
            // Рамка как у чипов и сегментов; переменные, а не border-color, чтобы hover/focus/invalid HeroUI продолжали работать
            '[--field-border-hover:var(--color-foreground)] [--field-border:var(--color-zinc-500)]',
            showClear && 'pe-20',
            triggerClassName,
          )}
        >
          <Select.Value className="text-base">
            {({ isPlaceholder }) =>
              isPlaceholder || !selectedOption ? (
                placeholder
              ) : (
                <span className="flex items-center gap-2">
                  {selectedOption.icon && (
                    <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center">
                      {selectedOption.icon}
                    </span>
                  )}
                  <span className="min-w-0 wrap-break-word">{selectedOption.label}</span>
                </span>
              )
            }
          </Select.Value>
          <Select.Indicator />
        </Select.Trigger>
        {showClear && (
          // Обычная кнопка, а не HeroUI Button: внутри Select любая Button из React Aria становится триггером списка
          <button
            type="button"
            className={cn(
              'absolute inset-y-0 end-7 my-auto inline-flex size-12 items-center justify-center rounded-full text-zinc-600',
              'hover:text-foreground',
              focusRingClassName,
              'motion-safe:transition-colors motion-safe:duration-200 motion-safe:ease-in-out',
            )}
            onClick={handleClear}
            disabled={isDisabled}
            aria-label={label ? `Очистить поле «${label}»` : 'Очистить выбор'}
          >
            <Xmark width={18} height={18} aria-hidden="true" />
          </button>
        )}
      </div>
      {description && <Description>{description}</Description>}
      <FieldError>{fieldError}</FieldError>
      <Select.Popover className={cn(searchable && 'flex flex-col overflow-hidden')}>
        {searchable ? (
          <Autocomplete filter={contains}>
            <SearchField autoFocus aria-label={searchPlaceholder} className="shrink-0 p-2">
              <SearchField.Group className="h-12">
                <SearchField.SearchIcon />
                <SearchField.Input className="text-base" placeholder={searchPlaceholder} />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField>
            {list}
          </Autocomplete>
        ) : (
          list
        )}
      </Select.Popover>
    </Select>
  );
};
