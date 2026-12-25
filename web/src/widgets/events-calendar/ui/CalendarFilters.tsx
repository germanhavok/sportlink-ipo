'use client';

import {
  EVENT_FORMAT_LABELS,
  REGISTRATION_MODE_LABELS,
  type IActivityFormat,
  type IRegistrationMode,
} from '@/entities/event';
import type { IUserLocationStatus } from '@/features/user-location';
import { getSpecialGroupsQueryOptions } from '@/shared/api/special-groups';
import type { ISport } from '@/shared/api/sports/model/types';
import { cn } from '@/shared/lib/cn';
import type { IChoiceOption } from '@/shared/ui/form/model/types';
import { FormSegmented } from '@/shared/ui/form/ui/FormSegmented';
import { FormSelect } from '@/shared/ui/form/ui/FormSelect';
import { FormToggle } from '@/shared/ui/form/ui/FormToggle';
import { Skeleton } from '@/shared/ui/Skeleton';
import { ghostButtonClassName, primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { ChevronDown, Magnifier, Sliders } from '@gravity-ui/icons';
import { Button, Input, Label, TextField } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { hasActiveFilters, type ICalendarFilters } from '../model/filters';

/** Размер полей фильтров — как у полей ввода и главных кнопок темы: 52px, радиус 15px. */
const FIELD_SIZE = 'min-h-13 rounded-[15px]';

/** Значение пункта «Все …»: пустую строку из адреса HeroUI Select как выбранный вариант не примет. */
const ALL = 'all';

const formatOptions: IChoiceOption[] = [
  { value: ALL, label: 'Все форматы' },
  ...(Object.keys(EVENT_FORMAT_LABELS) as IActivityFormat[]).map((format) => ({
    value: format,
    label: EVENT_FORMAT_LABELS[format],
  })),
];

const registrationOptions: IChoiceOption[] = [
  { value: ALL, label: 'Любая запись' },
  ...(Object.keys(REGISTRATION_MODE_LABELS) as IRegistrationMode[]).map((mode) => ({
    value: mode,
    label: REGISTRATION_MODE_LABELS[mode],
  })),
];

/** Заглушка поля «Подходит для…» на время загрузки групп: подпись, поле и подсказка тех же размеров, что у FormSelect. */
const SpecialGroupFieldSkeleton = () => (
  <div role="status" aria-label="Загружаем группы" className="flex flex-col gap-1.5">
    <span className="sr-only">Загружаем группы…</span>
    <Skeleton inline loading className="h-5 rounded-lg" containerClassName="w-28" />
    <Skeleton inline loading className="h-13 rounded-[15px]" />
    <Skeleton inline loading className="h-4 rounded-lg" containerClassName="w-4/5" />
  </div>
);

const LOCATION_OPTIONS = [
  { value: 'all', label: 'Везде' },
  { value: 'offline', label: 'Офлайн' },
  { value: 'online', label: 'Онлайн' },
];

const NEAR_ME_DESCRIPTION: Record<IUserLocationStatus, string> = {
  idle: 'Сначала ближайшие. Спросим, где вы, — координаты не сохраняем.',
  locating: 'Определяем, где вы… Координаты не сохраняем.',
  ready: 'Сначала ближайшие к вам. Онлайн-встречи — в конце списка.',
  denied: 'Не удалось определить место. Разрешите доступ к геолокации в браузере и включите снова.',
  unsupported: 'Браузер не умеет определять место.',
};

interface ICalendarFiltersProps {
  filters: ICalendarFilters;
  sports: ISport[];
  isSportsUnavailable: boolean;
  /** Виды спорта ещё грузятся: вместо списка показываем заглушку поля. */
  isSportsLoading?: boolean;
  isSearching: boolean;
  /** «Ближе ко мне» включено в адресе; сортировка работает, когда место определено. */
  isNearMe: boolean;
  locationStatus: IUserLocationStatus;
  onChange: (patch: Partial<ICalendarFilters>) => void;
  onNearMeChange: (isNearMe: boolean) => void;
  onReset: () => void;
  onSubmit: () => void;
}

interface IFiltersForm {
  specialGroupId: string | null;
  sportId: string | null;
  format: string | null;
  registrationMode: string | null;
  locationType: string;
  beginnerFriendly: boolean;
  nearMe: boolean;
}

/** Рендерит черновик фильтров. Кнопка «Найти» и Enter применяют его к календарю и URL. */
export const CalendarFilters = ({
  filters,
  sports,
  isSportsUnavailable,
  isSportsLoading = false,
  isSearching,
  isNearMe,
  locationStatus,
  onChange,
  onNearMeChange,
  onReset,
  onSubmit,
}: ICalendarFiltersProps) => {
  const id = useId();
  // Редкие фильтры спрятаны под аккордеон; если один из них уже задан (например, из ссылки), раскрываем сразу
  const moreActiveCount = [filters.specialGroupId, filters.format, filters.registrationMode].filter(
    (value) => value !== '',
  ).length;
  const [isMoreOpen, setMoreOpen] = useState(moreActiveCount > 0);
  const specialGroups = useQuery(getSpecialGroupsQueryOptions());
  const { control } = useForm<IFiltersForm>({
    values: {
      specialGroupId: filters.specialGroupId || ALL,
      sportId: filters.sportId || ALL,
      format: filters.format || ALL,
      registrationMode: filters.registrationMode || ALL,
      locationType: filters.locationType || 'all',
      beginnerFriendly: filters.beginnerFriendly === 'true',
      nearMe: isNearMe && locationStatus !== 'denied' && locationStatus !== 'unsupported',
    },
  });

  const sportOptions: IChoiceOption[] = [
    { value: ALL, label: isSportsUnavailable ? 'Виды спорта недоступны' : 'Все виды спорта' },
    ...sports.map((sport) => ({ value: String(sport.id), label: sport.name })),
  ];

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      aria-label="Фильтры календаря"
      className="flex flex-col gap-4"
    >
      {/* Строка поиска: поле, вид спорта и «Найти» одной высоты на одной линии */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 tablet-md:grid-cols-[minmax(0,1fr)_minmax(0,15rem)_auto] tablet-lg:grid-cols-[minmax(0,1fr)_18rem_auto]">
        <TextField
          type="search"
          className="relative col-span-2 min-w-0 tablet-md:col-span-1"
          value={filters.search}
          onChange={(search) => onChange({ search })}
        >
          <Label className="sr-only">Поиск мероприятий</Label>
          <Magnifier
            aria-hidden="true"
            className="pointer-events-none absolute start-4 top-1/2 z-10 size-5 -translate-y-1/2 text-muted"
          />
          {/* Рамка как у списков рядом: переменные, а не border-color, чтобы hover и фокус HeroUI продолжали работать */}
          <Input
            className="min-h-13 w-full rounded-[15px] border-2 ps-12 text-base [--field-border-hover:var(--color-foreground)] [--field-border:var(--color-zinc-500)]"
            placeholder="Название или место"
          />
        </TextField>
        {isSportsLoading ? (
          <div role="status" aria-label="Загружаем виды спорта" className="min-w-0">
            <span className="sr-only">Загружаем виды спорта…</span>
            <Skeleton inline loading className="h-13 rounded-[15px]" />
          </div>
        ) : (
          <FormSelect
            className="min-w-0"
            triggerClassName={FIELD_SIZE}
            hideLabel
            control={control}
            name="sportId"
            label="Вид спорта"
            disabled={isSportsUnavailable && !filters.sportId}
            options={sportOptions}
            onFieldChange={(value) => {
              onChange({ sportId: value === ALL ? '' : (value ?? '') });
              return value;
            }}
          />
        )}
        {/* Единственная тёмная кнопка в карточке: выбранные фильтры фиолетовые, и «Найти» среди них не терялась.
            Во время поиска остаётся тёмной — состояние видно по подписи, а не по серому «отключённому» виду */}
        <Button
          type="submit"
          className={cn(
            primaryButtonClassName,
            // На телефоне — квадрат с лупой, чтобы «Вид спорта» рядом помещался в одну строку
            'min-w-13 px-0 tablet-md:min-w-34 tablet-md:px-6',
            'disabled:opacity-100 data-[disabled=true]:cursor-progress data-[disabled=true]:opacity-100',
          )}
          isDisabled={isSearching}
        >
          <Magnifier aria-hidden="true" className="size-5 tablet-md:size-4" />
          <span className="sr-only tablet-md:not-sr-only">{isSearching ? 'Ищем…' : 'Найти'}</span>
        </Button>
      </div>

      {/* Быстрые фильтры: «Где» и переключатели — на одинаковых подложках, как переключатели над календарём */}
      <div className="flex flex-col gap-3 tablet-md:flex-row tablet-md:flex-wrap tablet-md:items-center">
        <FormSegmented
          variant="pills"
          hideLabel
          control={control}
          name="locationType"
          label="Где проходит"
          options={LOCATION_OPTIONS}
          onFieldChange={(value) => {
            onChange({ locationType: value === 'all' ? '' : (value as ICalendarFilters['locationType']) });
            return value;
          }}
        />
        <div className="flex flex-col gap-1 rounded-3xl border border-border bg-surface p-1 tablet-md:flex-row">
          <FormToggle
            variant="chip"
            control={control}
            name="beginnerFriendly"
            label="Для новичков"
            description="Только встречи, куда можно прийти без опыта."
            onFieldChange={(value) => {
              onChange({ beginnerFriendly: value ? 'true' : '' });
              return value;
            }}
          />
          <FormToggle
            variant="chip"
            control={control}
            name="nearMe"
            label="Ближе ко мне"
            description={NEAR_ME_DESCRIPTION[isNearMe ? locationStatus : 'idle']}
            disabled={locationStatus === 'unsupported' || (isNearMe && locationStatus === 'locating')}
            onFieldChange={(value) => {
              onNearMeChange(value);
              return value;
            }}
          />
        </div>
        <div className="flex items-center justify-between gap-2 tablet-md:ms-auto">
          <button
            type="button"
            id={`${id}-more-toggle`}
            aria-expanded={isMoreOpen}
            aria-controls={`${id}-more`}
            className={cn(
              'inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full px-4 text-base font-medium text-foreground',
              'hover:bg-surface-secondary aria-expanded:bg-surface-secondary motion-safe:transition-colors',
              'outline-none focus-visible:outline-solid focus-visible:outline-(length:--sl-focus-width) focus-visible:outline-offset-(--sl-focus-offset) focus-visible:outline-focus',
            )}
            onClick={() => setMoreOpen((open) => !open)}
          >
            <Sliders aria-hidden="true" className="size-4" />
            Ещё фильтры
            {moreActiveCount > 0 && (
              <span className="min-w-5 rounded-full bg-accent px-1.5 text-center text-xs leading-5 font-semibold text-accent-foreground tabular-nums">
                {moreActiveCount}
                <span className="sr-only"> активных</span>
              </span>
            )}
            <ChevronDown
              aria-hidden="true"
              className={cn('size-4 motion-safe:transition-transform', isMoreOpen && 'rotate-180')}
            />
          </button>
          <Button
            type="button"
            className={cn(ghostButtonClassName, 'min-h-12 px-3 text-base font-medium text-muted hover:text-foreground')}
            isDisabled={!hasActiveFilters(filters)}
            onPress={onReset}
          >
            Сбросить
          </Button>
        </div>
      </div>

      {/* Статус «Ближе ко мне» виден, только пока сортировка включена; живая область есть всегда, чтобы её озвучивали */}
      <p role="status" className="-mt-1 text-sm text-muted empty:hidden">
        {isNearMe ? NEAR_ME_DESCRIPTION[locationStatus] : ''}
      </p>

      {/* Плавное раскрытие через grid-rows 0fr → 1fr. inert, а не размонтирование: значения не теряются,
          а закрытые поля не попадают в Tab и не читаются скринридером */}
      <div
        id={`${id}-more`}
        role="region"
        aria-labelledby={`${id}-more-toggle`}
        inert={!isMoreOpen}
        className={cn(
          'grid motion-safe:transition-[grid-template-rows,opacity,margin] motion-safe:duration-200 motion-safe:ease-out',
          isMoreOpen ? 'grid-rows-[1fr] opacity-100' : '-mt-4 grid-rows-[0fr] opacity-0',
        )}
      >
        <div className="min-h-0 overflow-hidden">
          {/* Подложка того же цвета, что и раскрытая кнопка «Ещё фильтры», поля на ней белые */}
          <div className="grid items-start gap-3 rounded-[20px] bg-surface-secondary p-4 tablet-md:grid-cols-3 tablet-md:p-5">
            {specialGroups.isPending ? (
              <SpecialGroupFieldSkeleton />
            ) : (
              <FormSelect
                triggerClassName={FIELD_SIZE}
                control={control}
                name="specialGroupId"
                label="Подходит для…"
                description={
                  specialGroups.isError
                    ? 'Группы недоступны. Обновите страницу. Выбранный фильтр сохранён.'
                    : 'Только мероприятия, адаптированные для выбранной группы.'
                }
                disabled={specialGroups.isError}
                options={[
                  { value: ALL, label: 'Все мероприятия' },
                  ...(specialGroups.data ?? []).map((group) => ({ value: String(group.id), label: group.name })),
                  ...(filters.specialGroupId &&
                  !(specialGroups.data ?? []).some((group) => String(group.id) === filters.specialGroupId)
                    ? [{ value: filters.specialGroupId, label: 'Выбранная группа' }]
                    : []),
                ]}
                onFieldChange={(value) => {
                  onChange({ specialGroupId: value === ALL ? '' : (value ?? '') });
                  return value;
                }}
              />
            )}
            <FormSelect
              triggerClassName={FIELD_SIZE}
              control={control}
              name="format"
              label="Формат"
              options={formatOptions}
              onFieldChange={(value) => {
                onChange({ format: (value === ALL ? '' : (value ?? '')) as ICalendarFilters['format'] });
                return value;
              }}
            />
            <FormSelect
              triggerClassName={FIELD_SIZE}
              control={control}
              name="registrationMode"
              label="Способ записи"
              options={registrationOptions}
              onFieldChange={(value) => {
                onChange({
                  registrationMode: (value === ALL ? '' : (value ?? '')) as ICalendarFilters['registrationMode'],
                });
                return value;
              }}
            />
          </div>
        </div>
      </div>
    </form>
  );
};
