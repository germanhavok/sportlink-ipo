'use client';

import { getCustomSportsQueryOptions } from '@/shared/api/custom-sports/api/getCustomSports';
import { getApiErrorMessage } from '@/shared/api/errors';
import { getSportSuggestionsQueryOptions } from '@/shared/api/sports/api/getSportSuggestions';
import { getSportsQueryOptions } from '@/shared/api/sports/api/getSports';
import type { ISport } from '@/shared/api/sports/model/types';
import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Check, Pencil } from '@gravity-ui/icons';
import { Button, Input, Label, TextField } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { cleanSportQuery, getPickerView } from '../model/getPickerView';
import { getSportPickerLabel, toCatalogPickerValue, toExistingCustomPickerValue } from '../model/selection';
import type { IPickerSport, ISportPickerValue } from '../model/types';
import { PopularSportsSkeleton, ShowAllSportsSkeleton, SportListSkeleton } from './SportPickerSkeletons';

const SEARCH_DEBOUNCE_MS = 300;

export interface ISportPickerProps {
  value: ISportPickerValue | null;
  onChange: (value: ISportPickerValue | null) => void;
  className?: string;
}

const toPickerSport = (sport: { id: number; name: string }): IPickerSport => ({
  id: sport.id,
  name: sport.name,
});

const tileClassName = cn(
  'flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border px-4 text-left text-base font-medium',
  'motion-safe:transition-colors motion-safe:duration-200 motion-safe:ease-in-out',
  'outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2',
  'border-zinc-300 bg-background text-foreground hover:border-accent hover:bg-zinc-50',
);

const CustomSportButton = ({ name, onChoose }: { name: string; onChoose: (name: string) => void }) => (
  <button type="button" className={tileClassName} onClick={() => onChoose(name)}>
    Указать своё: «{name}»
  </button>
);

/**
 * Рендерит одиночный выбор вида спорта: крупные плитки популярных, поиск,
 * подсказку «Возможно, вы имели в виду» и свой вариант, если справочник ничего не нашёл.
 * Выбранное значение живёт снаружи; «Изменить» сбрасывает его и возвращает к поиску.
 */
export const SportPicker = ({ value, onChange, className }: ISportPickerProps) => {
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const shouldFocusSearch = useRef(false);
  const listId = useId();
  const cleaned = cleanSportQuery(debouncedQuery);
  const isSearching = cleaned !== '';

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!shouldFocusSearch.current || value) {
      return;
    }
    shouldFocusSearch.current = false;
    searchRef.current?.focus();
  }, [value]);

  // Шаблон с закреплёнными полями читаем заново при каждом открытии: иначе правка в админке дойдёт до формы не сразу
  const popular = useQuery(getSportsQueryOptions(undefined, { staleTime: 0 }));
  const search = useQuery({
    ...getSportsQueryOptions(cleaned, { staleTime: 0 }),
    enabled: isSearching,
  });
  const results = isSearching && search.isSuccess ? search.data : [];
  const needHints = isSearching && search.isSuccess && results.length === 0;
  const suggestions = useQuery({
    ...getSportSuggestionsQueryOptions(cleaned),
    enabled: needHints,
  });
  const customSports = useQuery({
    ...getCustomSportsQueryOptions(cleaned),
    enabled: needHints,
  });
  const hintsPending = needHints && (suggestions.isPending || customSports.isPending);
  const view = getPickerView(
    isSearching && search.isSuccess ? cleaned : '',
    results.map(toPickerSport),
    suggestions.isSuccess ? suggestions.data.map(toPickerSport) : [],
    customSports.isSuccess ? customSports.data.map(toPickerSport) : [],
  );
  const popularTiles = (popular.data ?? []).filter((sport) => sport.isPopular);
  const otherSports = (popular.data ?? [])
    .filter((sport) => !sport.isPopular)
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'));

  const chooseCatalog = (sport: ISport) => {
    onChange(toCatalogPickerValue(sport));
  };

  const edit = () => {
    shouldFocusSearch.current = true;
    setQuery('');
    setDebouncedQuery('');
    onChange(null);
  };

  return (
    <div className={cn('flex flex-col gap-5', className)}>
      {value ? (
        <div className="flex flex-col gap-3 rounded-xl border-2 border-accent bg-accent p-4 text-accent-foreground tablet-sm:flex-row tablet-sm:items-center tablet-sm:justify-between">
          <p className="flex items-center gap-2 text-body-large font-medium">
            <Check width={22} height={22} aria-hidden="true" />
            <span>
              Выбрано: <span className="font-semibold">{getSportPickerLabel(value)}</span>
            </span>
          </p>
          <Button
            type="button"
            className={cn(secondaryButtonClassName, 'border-accent-foreground bg-background text-foreground')}
            onPress={edit}
          >
            <Pencil width={18} height={18} aria-hidden="true" />
            Изменить
          </Button>
        </div>
      ) : (
        <>
          {popular.isError && (
            <ErrorAlert title="Не удалось загрузить виды спорта" message={getApiErrorMessage(popular.error)} />
          )}

          {!isSearching && popular.isPending && <PopularSportsSkeleton />}

          {!isSearching && popular.isSuccess && (
            <div
              role="group"
              aria-label="Популярные виды спорта"
              className="grid grid-cols-2 gap-3 tablet-md:grid-cols-3"
            >
              {popularTiles.map((sport) => (
                <button key={sport.id} type="button" className={tileClassName} onClick={() => chooseCatalog(sport)}>
                  {sport.name}
                </button>
              ))}
            </div>
          )}

          <TextField className="flex flex-col gap-1.5" name="sport-search" value={query} onChange={setQuery}>
            <Label className="text-base font-medium">Другие виды спорта</Label>
            <Input ref={searchRef} placeholder="Например, футбол" className="h-12 text-base" autoComplete="off" />
          </TextField>

          {!isSearching && popular.isPending && <ShowAllSportsSkeleton />}

          {!isSearching && popular.isSuccess && (
            <section className="flex flex-col gap-3" aria-label="Другие виды спорта">
              <Button
                type="button"
                className={secondaryButtonClassName}
                onPress={() => setShowAll((current) => !current)}
              >
                {showAll ? 'Свернуть список' : 'Показать все'}
              </Button>
              {showAll && (
                <div
                  role="group"
                  aria-label="Все остальные виды спорта"
                  className="grid grid-cols-1 gap-2 tablet-sm:grid-cols-2"
                >
                  {otherSports.map((sport) => (
                    <button key={sport.id} type="button" className={tileClassName} onClick={() => chooseCatalog(sport)}>
                      {sport.name}
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {isSearching && search.isPending && <SportListSkeleton count={3} label="Ищем виды спорта" />}

          {isSearching && search.isError && (
            <ErrorAlert title="Не удалось выполнить поиск" message={getApiErrorMessage(search.error)} />
          )}

          {view.mode === 'matches' && (
            <div role="group" aria-labelledby={listId} className="flex flex-col gap-2">
              <p id={listId} className="text-base font-medium text-zinc-600">
                Нашли в справочнике
              </p>
              {results.map((sport) => (
                <button key={sport.id} type="button" className={tileClassName} onClick={() => chooseCatalog(sport)}>
                  {sport.name}
                </button>
              ))}
            </div>
          )}

          {needHints && hintsPending && <SportListSkeleton count={2} label="Подбираем похожие виды" />}

          {needHints && (suggestions.isError || customSports.isError) && (
            <ErrorAlert
              title="Не удалось подобрать похожие виды"
              message={getApiErrorMessage(suggestions.error ?? customSports.error)}
            />
          )}

          {view.mode === 'empty' && !hintsPending && (
            <div className="flex flex-col gap-4">
              {view.suggestions.length > 0 && (
                <div role="group" aria-label="Возможно, вы имели в виду" className="flex flex-col gap-2">
                  <p className="text-base font-medium text-zinc-600">Возможно, вы имели в виду:</p>
                  {view.suggestions.map((sport) => {
                    const source = suggestions.data?.find((item) => item.id === sport.id);
                    return (
                      <button
                        key={sport.id}
                        type="button"
                        className={tileClassName}
                        onClick={() => source && chooseCatalog(source)}
                      >
                        {sport.name}
                      </button>
                    );
                  })}
                </div>
              )}

              {view.alreadyUsed.length > 0 && (
                <div role="group" aria-label="Уже указывали" className="flex flex-col gap-2">
                  {view.alreadyUsed.map((sport) => (
                    <button
                      key={sport.id}
                      type="button"
                      className={tileClassName}
                      onClick={() => onChange(toExistingCustomPickerValue(sport))}
                    >
                      Уже указывали: {sport.name}
                    </button>
                  ))}
                </div>
              )}

              {view.customName && (
                <CustomSportButton
                  name={view.customName}
                  onChoose={(customSportName) => onChange({ kind: 'custom', customSportName })}
                />
              )}

              {view.suggestions.length === 0 && view.alreadyUsed.length === 0 && !view.customName && (
                <p className="text-base text-zinc-600">Ничего не нашли. Введите название подлиннее.</p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
