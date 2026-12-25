'use client';

import { cn } from '@/shared/lib/cn';
import { IChoiceOption, IFormField } from '@/shared/ui/form/model/types';
import { FieldSkeleton } from '@/shared/ui/form/ui/FieldSkeleton';
import { Check } from '@gravity-ui/icons';
import { Description, FieldError, Label, Radio, RadioGroup } from '@heroui/react';
import { FieldValues, useController } from 'react-hook-form';

export interface IFormSegmentedProps<V extends FieldValues, T extends string = string> extends IFormField<
  V,
  T,
  T | null
> {
  label: string;
  /** 2–4 взаимоисключающих варианта. */
  options: IChoiceOption[];
  description?: string;
  /**
   * `cards` — крупные карточки с рамкой (по умолчанию). `pills` — компактные «пилюли» на общей подложке,
   * как переключатели вида календаря: для панелей фильтров.
   */
  variant?: 'cards' | 'pills';
  /** Подпись остаётся для скринридера, но не видна — когда варианты говорят сами за себя. */
  hideLabel?: boolean;
  className?: string;
}

/** Рендерит выбор одного из нескольких вариантов крупными кнопками в ряд с семантикой radiogroup. */
export const FormSegmented = <V extends FieldValues, T extends string = string>({
  name,
  control,
  defaultValue,
  disabled,
  shouldUnregister,
  label,
  options,
  description,
  variant = 'cards',
  hideLabel = false,
  onFieldChange,
  isLoading = false,
  className,
}: IFormSegmentedProps<V, T>) => {
  const { field, fieldState, formState } = useController({ name, control, defaultValue, disabled, shouldUnregister });
  const isDisabled = formState.isSubmitting || field.disabled;
  const fieldError = fieldState.isTouched || formState.isSubmitted ? fieldState.error?.message : undefined;
  const isPills = variant === 'pills';

  if (isLoading) {
    return (
      <FieldSkeleton
        variant="cards"
        label={label}
        hasLabel={!hideLabel}
        hasDescription={Boolean(description)}
        count={options.length || 3}
        className={className}
      />
    );
  }

  return (
    <RadioGroup
      // RHF фокусирует поле с ошибкой: отдаём выбранный вариант, иначе первый доступный
      ref={(node) =>
        field.ref(
          node && {
            focus: () =>
              (
                node.querySelector<HTMLInputElement>('input:checked') ??
                node.querySelector<HTMLInputElement>('input:not(:disabled)')
              )?.focus(),
          },
        )
      }
      // flex-nowrap: горизонтальная RadioGroup в HeroUI ставит flex-wrap, и в колонке сетка вариантов вытягивается в высоту
      className={cn('flex flex-col flex-nowrap gap-1.5', className)}
      orientation="horizontal"
      isInvalid={fieldError !== undefined}
      isDisabled={isDisabled}
      validationBehavior="aria"
      name={field.name}
      value={field.value || null}
      onChange={(value) => {
        const next = options.find((option) => option.value === value)?.value;
        if (next === undefined) {
          return;
        }
        const typed = next as T;
        onFieldChange?.(typed);
        field.onChange(typed);
      }}
      onBlur={field.onBlur}
    >
      <Label className={cn(hideLabel && 'sr-only')}>{label}</Label>
      <div
        className={
          isPills
            ? // Та же подложка, что у переключателей «Анонс / Архив» и «День … Список» над календарём
              'grid grid-flow-col auto-cols-fr gap-1 rounded-3xl border border-border bg-surface p-1'
            : 'grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2'
        }
      >
        {options.map((option) => (
          <Radio
            key={option.value}
            value={option.value}
            isDisabled={option.isDisabled}
            className={cn(
              isPills
                ? [
                    'group relative min-h-12 min-w-0 items-center justify-center rounded-full px-4 text-center',
                    'text-foreground motion-safe:transition-colors motion-safe:duration-200 motion-safe:ease-in-out',
                    'not-data-selected:has-[[data-hovered]]:bg-surface-secondary',
                    'data-selected:bg-accent data-selected:text-accent-foreground',
                  ]
                : [
                    'group relative min-h-12 min-w-0 items-center justify-center gap-0.5 rounded-xl border-2 px-4 py-2.5 text-center',
                    'border-zinc-500 bg-background text-foreground',
                    'motion-safe:transition-colors motion-safe:duration-200 motion-safe:ease-in-out',
                    'has-[[data-hovered]]:border-foreground',
                    'data-selected:border-accent data-selected:bg-accent data-selected:text-accent-foreground',
                    '[&[data-invalid]:not([data-selected])]:border-foreground-error',
                  ],
              'has-[[data-focus-visible]]:outline-2 has-[[data-focus-visible]]:outline-offset-2 has-[[data-focus-visible]]:outline-foreground has-[[data-focus-visible]]:outline-solid',
              'data-disabled:cursor-not-allowed data-disabled:opacity-50',
            )}
          >
            {/* static + ::after растягивают зону нажатия на всю карточку, не включая пояснение в имя варианта */}
            <Radio.Content
              className={
                isPills
                  ? 'static flex items-center justify-center gap-1.5 text-base font-medium text-inherit after:absolute after:inset-0 after:rounded-[inherit]'
                  : 'static flex items-center justify-center gap-2 text-base font-medium text-inherit after:absolute after:inset-0 after:rounded-[inherit]'
              }
            >
              {/* Выбор виден не только по цвету: галочка вместо иконки, как у чипов */}
              <Check
                aria-hidden="true"
                className={
                  isPills
                    ? 'hidden size-4 shrink-0 group-data-selected:inline-block'
                    : 'hidden size-5 shrink-0 group-data-selected:inline-block'
                }
              />
              {option.icon && (
                <span aria-hidden="true" className="inline-flex shrink-0 group-data-selected:hidden">
                  {option.icon}
                </span>
              )}
              <span className="wrap-break-word">{option.label}</span>
            </Radio.Content>
            {option.description && (
              <Description className="ps-0 text-sm text-zinc-600 group-data-selected:text-accent-foreground">
                {option.description}
              </Description>
            )}
          </Radio>
        ))}
      </div>
      {description && <Description>{description}</Description>}
      <FieldError>{fieldError}</FieldError>
    </RadioGroup>
  );
};
