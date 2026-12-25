'use client';

import { EVENT_FORMAT_LABELS, type IActivityFormat } from '@/entities/event';
import type { ISportsFilters } from '@/features/sports-search';
import { EMPTY_SPORTS_FILTERS, hasActiveSportsFilters, SPORTS_SEARCH_MAX_LENGTH } from '@/features/sports-search';
import { cn } from '@/shared/lib/cn';
import { Button } from '@heroui/react';
import { useId } from 'react';

const segmentClassName = (isActive: boolean) =>
  cn(
    'h-10 rounded-full px-4 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-foreground',
    isActive ? 'bg-accent text-accent-foreground' : 'text-foreground hover:bg-zinc-200',
  );

const fieldClassName =
  'h-12 w-full min-w-0 rounded-xl border border-zinc-300 bg-background px-4 text-foreground outline-none focus:ring-2 focus:ring-accent';

interface ISportsFiltersProps {
  filters: ISportsFilters;
  /** Форматы, которые встречаются в справочнике, с числом видов спорта. */
  formats: [IActivityFormat, number][];
  canFilterMine: boolean;
  onChange: (patch: Partial<ISportsFilters>) => void;
}

/** Поиск и фильтры каталога: применяются сразу, без кнопки «Найти». */
export const SportsFilters = ({ filters, formats, canFilterMine, onChange }: ISportsFiltersProps) => {
  const id = useId();

  return (
    <form
      role="search"
      aria-label="Поиск видов спорта"
      className="grid gap-4"
      onSubmit={(event) => event.preventDefault()}
    >
      <div>
        <label className="mb-1.5 block text-sm font-medium" htmlFor={`${id}-search`}>
          Название вида спорта
        </label>
        <input
          id={`${id}-search`}
          type="search"
          maxLength={SPORTS_SEARCH_MAX_LENGTH}
          className={fieldClassName}
          placeholder="Например, бег или шахматы"
          autoComplete="off"
          value={filters.search}
          onChange={(event) => onChange({ search: event.target.value })}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Формат" className="flex flex-wrap rounded-3xl bg-zinc-100 p-1">
          <button
            type="button"
            aria-pressed={filters.format === ''}
            className={segmentClassName(filters.format === '')}
            onClick={() => onChange({ format: '' })}
          >
            Любой формат
          </button>
          {formats.map(([format, count]) => (
            <button
              key={format}
              type="button"
              aria-pressed={filters.format === format}
              className={segmentClassName(filters.format === format)}
              onClick={() => onChange({ format: filters.format === format ? '' : format })}
            >
              {EVENT_FORMAT_LABELS[format]} <span className="opacity-60">{count}</span>
            </button>
          ))}
        </div>
        <div role="group" aria-label="Дополнительно" className="flex flex-wrap rounded-3xl bg-zinc-100 p-1">
          <button
            type="button"
            aria-pressed={filters.beginnerOnly}
            className={segmentClassName(filters.beginnerOnly)}
            onClick={() => onChange({ beginnerOnly: !filters.beginnerOnly })}
          >
            Для новичков
          </button>
          {canFilterMine && (
            <button
              type="button"
              aria-pressed={filters.mineOnly}
              className={segmentClassName(filters.mineOnly)}
              onClick={() => onChange({ mineOnly: !filters.mineOnly })}
            >
              Только мои
            </button>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          isDisabled={!hasActiveSportsFilters(filters)}
          onPress={() => onChange(EMPTY_SPORTS_FILTERS)}
        >
          Сбросить
        </Button>
      </div>
    </form>
  );
};
