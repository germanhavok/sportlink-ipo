'use client';

import { cn } from '@/shared/lib/cn';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { useTransitionRouter } from '@/shared/ui/TransitionLink/lib/useTransitionRouter';
import { Magnifier } from '@gravity-ui/icons';
import { Button, FieldError, Input, Label, TextField } from '@heroui/react';
import { Control, useController, useForm } from 'react-hook-form';
import { getOrganizationsListUrl } from '../model/params';
import { IOrganizationsSearchFormValues, useOrganizationsSearchFormSchema } from '../model/schema';

export interface IOrganizationsSearchFormProps {
  initialSearch: string;
  className?: string;
}

/**
 * Поиск организаций по названию — строкой как на «Найти активность»: поле с лупой и тёмная «Найти».
 * Запрос хранится в URL, поэтому им можно поделиться и вернуться «Назад».
 */
export const OrganizationsSearchForm = ({ initialSearch, className }: IOrganizationsSearchFormProps) => {
  const router = useTransitionRouter();
  const { resolvedSchema } = useOrganizationsSearchFormSchema();
  const { control, handleSubmit } = useForm<IOrganizationsSearchFormValues>({
    defaultValues: { search: initialSearch },
    resolver: resolvedSchema,
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });

  const onSubmit = handleSubmit(({ search }) => {
    router.push(getOrganizationsListUrl({ search, page: 1 }));
  });

  return (
    <form
      role="search"
      aria-label="Поиск организаций"
      className={cn('grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3', className)}
      onSubmit={onSubmit}
      noValidate
    >
      <SearchField control={control} />
      {/* На телефоне — квадрат с лупой, как у поиска мероприятий */}
      <Button type="submit" className={cn(primaryButtonClassName, 'min-w-13 px-0 tablet-md:min-w-34 tablet-md:px-6')}>
        <Magnifier aria-hidden="true" className="size-5 tablet-md:size-4" />
        <span className="sr-only tablet-md:not-sr-only">Найти</span>
      </Button>
    </form>
  );
};

/** Поле запроса с лупой; подпись — только для скринридера, ошибка длины появляется после попытки отправки. */
const SearchField = ({ control }: { control: Control<IOrganizationsSearchFormValues> }) => {
  const {
    field: { ref, name, value, onChange, onBlur },
    fieldState,
    formState,
  } = useController({ name: 'search', control });
  const fieldError = formState.isSubmitted ? fieldState.error?.message : undefined;

  return (
    <TextField
      type="search"
      className="relative flex min-w-0 flex-col gap-1.5"
      isInvalid={fieldError !== undefined}
      validationBehavior="aria"
      name={name}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
    >
      <Label className="sr-only">Название организации</Label>
      {/* Лупа по центру поля высотой 52px, а не всего TextField — под полем может появиться ошибка */}
      <Magnifier
        aria-hidden="true"
        className="pointer-events-none absolute start-4 top-6.5 z-10 size-5 -translate-y-1/2 text-muted"
      />
      {/* Рамка как у поиска мероприятий: переменные, а не border-color, чтобы hover и фокус HeroUI продолжали работать */}
      <Input
        ref={ref}
        className="min-h-13 w-full rounded-[15px] border-2 ps-12 text-base [--field-border-hover:var(--color-foreground)] [--field-border:var(--color-zinc-500)]"
        placeholder="Название"
      />
      <FieldError>{fieldError}</FieldError>
    </TextField>
  );
};
