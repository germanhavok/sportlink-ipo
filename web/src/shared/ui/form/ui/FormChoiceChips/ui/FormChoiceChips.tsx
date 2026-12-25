'use client';

import { cn } from '@/shared/lib/cn';
import {
  buildMultipleChoiceValue,
  buildSingleChoiceValue,
  isLimitReached,
  isOptionDisabled,
  normalizeOtherText,
  OTHER_VALUE,
  splitMultipleChoiceValue,
  splitSingleChoiceValue,
  toggleValue,
} from '@/shared/ui/form/lib/choice';
import { IChoiceOption, IFormField } from '@/shared/ui/form/model/types';
import { FieldSkeleton } from '@/shared/ui/form/ui/FieldSkeleton';
import { Check } from '@gravity-ui/icons';
import { Description, ErrorMessage, FieldError, Input, Label, Tag, TagGroup, TextField } from '@heroui/react';
import { useEffect, useRef, useState } from 'react';
import { FieldValues, useController } from 'react-hook-form';

interface IFormChoiceChipsBaseProps {
  label: string;
  options: IChoiceOption[];
  description?: string;
  /** Добавляет чип «Другое»: при выборе открывается поле, введённый текст становится значением. */
  allowOther?: boolean;
  otherLabel?: string;
  otherPlaceholder?: string;
  className?: string;
}

export interface IFormChoiceChipsSingleProps<V extends FieldValues>
  extends IFormField<V, string | null>, IFormChoiceChipsBaseProps {
  mode: 'single';
}

export interface IFormChoiceChipsMultipleProps<V extends FieldValues>
  extends IFormField<V, string[]>, IFormChoiceChipsBaseProps {
  mode: 'multiple';
  maxSelected?: number;
}

export type IFormChoiceChipsProps<V extends FieldValues> =
  IFormChoiceChipsSingleProps<V> | IFormChoiceChipsMultipleProps<V>;

type IChoiceMode = IFormChoiceChipsProps<FieldValues>['mode'];

/** Выбор в терминах чипов: `selected` может содержать `OTHER_VALUE`, `otherText` — сырой текст поля «Другое». */
interface IChoiceDraft {
  selected: string[];
  otherText: string;
}

const toDraft = (mode: IChoiceMode, value: unknown, optionValues: string[]): IChoiceDraft => {
  if (mode === 'multiple') {
    return splitMultipleChoiceValue(Array.isArray(value) ? value : [], optionValues);
  }

  const { selected, otherText } = splitSingleChoiceValue(typeof value === 'string' ? value : null, optionValues);

  return { selected: selected === null ? [] : [selected], otherText };
};

const toValue = (mode: IChoiceMode, { selected, otherText }: IChoiceDraft): string | string[] | null =>
  mode === 'multiple'
    ? buildMultipleChoiceValue(selected, otherText)
    : buildSingleChoiceValue(selected[0] ?? null, otherText);

const isSameValue = (current: unknown, next: string | string[] | null) =>
  Array.isArray(current) && Array.isArray(next)
    ? current.length === next.length && current.every((item, index) => item === next[index])
    : (current ?? null) === next;

/**
 * Рендерит одиночный или множественный выбор чипами (TagGroup: стрелки внутри группы, пробел/Enter выбирают).
 * Опционально — чип «Другое» с полем для своего варианта; при `maxSelected` остальные чипы блокируются на лимите.
 */
export const FormChoiceChips = <V extends FieldValues>(props: IFormChoiceChipsProps<V>) => {
  const {
    mode,
    name,
    control,
    defaultValue,
    disabled,
    shouldUnregister,
    label,
    options,
    description,
    allowOther = false,
    otherLabel = 'Другое',
    otherPlaceholder = 'Впишите свой вариант',
    isLoading = false,
    className,
  } = props;
  const maxSelected = props.mode === 'multiple' ? props.maxSelected : undefined;

  const { field, fieldState, formState } = useController({ name, control, defaultValue, disabled, shouldUnregister });
  const { value: fieldValue, onChange: onFieldValueChange, onBlur: onFieldBlur, ref: registerRef } = field;
  const isDisabled = formState.isSubmitting || Boolean(field.disabled);
  const fieldError = fieldState.isTouched || formState.isSubmitted ? fieldState.error?.message : undefined;

  const optionValues = options.map((option) => option.value);
  const optionsKey = optionValues.join('\n');
  const chipValues = allowOther ? [...optionValues, OTHER_VALUE] : optionValues;
  const isInteracted = fieldState.isTouched || formState.isSubmitted;

  const [draft, setDraft] = useState(() => toDraft(mode, fieldValue, optionValues));
  const [synced, setSynced] = useState({ value: fieldValue as unknown, optionsKey, isInteracted });

  // Чипы пересобираем из значения, когда его сменили снаружи (setValue, reset), пришли другие опции
  // или форму сбросили: touched/submitted обратно в false уходят только при reset. Сброс к тому же
  // значению (null → null) иначе не виден, а открытый пустой «Другое» остался бы на экране.
  // Своё значение не трогаем — пропал бы открытый пустой «Другое» и пробел в конце набираемого текста.
  if (fieldValue !== synced.value || optionsKey !== synced.optionsKey || isInteracted !== synced.isInteracted) {
    setSynced({ value: fieldValue, optionsKey, isInteracted });

    const isReset = synced.isInteracted && !isInteracted;

    if (isReset || optionsKey !== synced.optionsKey || !isSameValue(fieldValue, toValue(mode, draft))) {
      setDraft(toDraft(mode, fieldValue, optionValues));
    }
  }

  const listRef = useRef<HTMLDivElement>(null);
  const otherInputRef = useRef<HTMLInputElement>(null);

  // RHF фокусирует поле с ошибкой: открытое «Другое», иначе выбранный или первый доступный чип.
  // Фокус на самом списке React Aria не переносит на чип, и первая стрелка перескочила бы первый вариант.
  useEffect(() => {
    registerRef({
      focus: () =>
        (
          otherInputRef.current ??
          listRef.current?.querySelector<HTMLElement>('[role="row"][aria-selected="true"]') ??
          listRef.current?.querySelector<HTMLElement>('[role="row"]:not([aria-disabled="true"])')
        )?.focus(),
    });
  }, [registerRef]);

  const isOtherOpen = allowOther && draft.selected.includes(OTHER_VALUE);
  const selectedCount = draft.selected.length;
  const isAtLimit = isLimitReached(draft.selected, maxSelected);
  // Ошибка относится к своему варианту, когда он и есть значение (single) или ещё не вписан (multiple).
  const isOtherErrorTarget = isOtherOpen && (mode === 'single' || !normalizeOtherText(draft.otherText));
  const groupError = isOtherErrorTarget ? undefined : fieldError;
  const otherError = isOtherErrorTarget ? fieldError : undefined;

  const disabledKeys = chipValues.filter(
    (value) => isDisabled || options.some((option) => option.value === value && option.isDisabled),
  );

  const commit = (next: IChoiceDraft) => {
    const value = toValue(mode, next);

    setDraft(next);
    // Тип значения задаёт mode: toValue строит массив для multiple и строку или null для single.
    (props.onFieldChange as ((value: string | string[] | null) => unknown) | undefined)?.(value);
    onFieldValueChange(value);
  };

  const handleSelectionChange = (keys: 'all' | Set<string | number>) => {
    const enabledValues = chipValues.filter((value) => !disabledKeys.includes(value));
    const nextKeys = keys === 'all' ? [...draft.selected, ...enabledValues] : [...keys].map(String);

    if (mode === 'single') {
      commit({ ...draft, selected: nextKeys.slice(0, 1) });
      return;
    }

    // Снятия — первыми, затем добавления по одному: лимит и порядок выбора держит toggleValue.
    const removed = draft.selected.filter((value) => !nextKeys.includes(value));
    const added = nextKeys.filter((key) => !draft.selected.includes(key));
    let selected = draft.selected;

    for (const value of [...removed, ...added]) {
      selected = toggleValue(selected, value, { maxSelected });
    }

    commit({ ...draft, selected });
  };

  const renderChip = (value: string, text: string, option?: IChoiceOption) => {
    // На лимите чип не уходит в disabledKeys: стрелки должны до него доходить, а добавление отклонит toggleValue.
    const isBlocked = mode === 'multiple' && isOptionDisabled(draft.selected, value, maxSelected);
    const accessibleText = option?.description ? `${text}. ${option.description}` : text;

    return (
      <Tag
        key={value}
        id={value}
        // textValue становится aria-label строки: так блокировку на лимите слышно на каждом чипе
        textValue={isBlocked ? `${accessibleText}, недоступно — выбрано максимум` : accessibleText}
        className={cn(
          'min-h-11 max-w-full min-w-11 gap-2 border-2 px-4 py-2 text-start text-base font-medium',
          option?.description ? 'rounded-2xl' : 'rounded-full',
          'border-zinc-500 bg-background text-foreground [&_svg]:size-5',
          'motion-safe:transition-colors motion-safe:duration-200 motion-safe:ease-in-out',
          'data-hovered:border-foreground',
          'data-selected:border-accent data-selected:bg-accent data-selected:text-accent-foreground',
          'data-selected:data-hovered:border-accent-hover data-selected:data-hovered:bg-accent-hover',
          groupError !== undefined && 'not-data-selected:not-data-disabled:border-foreground-error',
          'data-focus-visible:ring-0 data-focus-visible:ring-offset-0 data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-foreground data-focus-visible:outline-solid',
          'data-disabled:cursor-not-allowed data-disabled:opacity-50',
          isBlocked && 'cursor-not-allowed opacity-50 data-hovered:border-zinc-500',
        )}
      >
        {({ isSelected }) => (
          <>
            {isSelected ? (
              <Check aria-hidden="true" />
            ) : (
              option?.icon && (
                <span aria-hidden="true" className="inline-flex shrink-0">
                  {option.icon}
                </span>
              )
            )}
            <span className="flex min-w-0 flex-col">
              <span className="wrap-break-word">{text}</span>
              {option?.description && (
                <span className="text-sm font-normal wrap-break-word opacity-80">{option.description}</span>
              )}
            </span>
          </>
        )}
      </Tag>
    );
  };

  if (isLoading) {
    return (
      <FieldSkeleton
        variant="chips"
        label={label}
        hasDescription={Boolean(description)}
        count={options.length || 6}
        className={className}
      />
    );
  }

  return (
    <div
      className={cn('flex flex-col gap-3', className)}
      // Поле «тронуто», когда фокус ушёл из всей группы, включая поле «Другое».
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          onFieldBlur();
        }
      }}
    >
      <TagGroup
        className="gap-1.5"
        selectionMode={mode}
        selectedKeys={draft.selected}
        disabledKeys={disabledKeys}
        escapeKeyBehavior="none"
        onSelectionChange={handleSelectionChange}
      >
        <Label isInvalid={groupError !== undefined}>{label}</Label>
        <TagGroup.List ref={listRef} className="gap-2">
          {options.map((option) => renderChip(option.value, option.label, option))}
          {allowOther && renderChip(OTHER_VALUE, otherLabel)}
        </TagGroup.List>
        {(description || maxSelected !== undefined) && (
          <Description className="p-0">
            {description}
            {maxSelected !== undefined && (
              <span className="block" role="status" aria-atomic="true">
                Выбрано {selectedCount} из {maxSelected}
                {isAtLimit && '. Чтобы выбрать другой вариант, снимите один из выбранных'}
              </span>
            )}
          </Description>
        )}
        {/* Узел ошибки держим в DOM всегда: React Aria связывает aria-describedby только с тем, что есть при монтировании */}
        <ErrorMessage className="px-1 empty:hidden">{groupError}</ErrorMessage>
      </TagGroup>
      {isOtherOpen && (
        <TextField
          className="flex flex-col gap-1.5"
          isInvalid={otherError !== undefined}
          isDisabled={isDisabled}
          validationBehavior="aria"
          value={draft.otherText}
          onChange={(otherText) => commit({ ...draft, otherText })}
        >
          <Label>
            <span className="sr-only">{label}: </span>
            Ваш вариант
          </Label>
          <Input ref={otherInputRef} placeholder={otherPlaceholder} className="min-h-11 text-base" />
          <FieldError>{otherError}</FieldError>
        </TextField>
      )}
    </div>
  );
};
