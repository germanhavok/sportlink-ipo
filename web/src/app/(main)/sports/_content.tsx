'use client';

import type { IActivityFormat } from '@/entities/event';
import {
  EMPTY_SPORTS_FILTERS,
  filterSports,
  getSportsListUrl,
  groupSportsByLetter,
  hasActiveSportsFilters,
  type ISportsFilters,
} from '@/features/sports-search';
import { getApiErrorMessage } from '@/shared/api/errors';
import { getMyProfileQueryOptions } from '@/shared/api/profile/api/getMyProfile';
import { getSportsQueryOptions } from '@/shared/api/sports/api/getSports';
import { getSportRoute } from '@/shared/lib/constants/routesEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { SportCard } from './_card';
import { SportsFilters } from './_filters';

export interface ISportsPageContentProps {
  search: string;
}

/** Рендерит каталог видов спорта с поиском и алфавитным справочником; скрывает фильтры и счётчик при пустом каталоге. */
const SportsPageContent = ({ search }: ISportsPageContentProps) => {
  const { data, isPending, isError, error, refetch } = useQuery(getSportsQueryOptions(undefined));
  const profile = useQuery(getMyProfileQueryOptions({ retry: false }));
  const [filters, setFilters] = useState<ISportsFilters>({ ...EMPTY_SPORTS_FILTERS, search });

  const sports = (data ?? [])
    .filter((sport) => sport.isAdminDefined)
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  const mineIds = new Set(profile.data?.interests.map((interest) => interest.sport.id) ?? []);
  const quick = profile.isSuccess ? sports.filter((sport) => mineIds.has(sport.id)) : [];
  const quickSports = quick.length ? quick : sports.filter((sport) => sport.isPopular);
  const quickTitle = quick.length ? 'Ваши виды спорта' : 'Популярное';
  const filtered = filterSports(sports, filters, mineIds);
  const groups = groupSportsByLetter(filtered);
  const isFiltered = hasActiveSportsFilters(filters);
  const formats = [
    ...sports.reduce(
      (counts, sport) => counts.set(sport.defaultFormat, (counts.get(sport.defaultFormat) ?? 0) + 1),
      new Map<IActivityFormat, number>(),
    ),
  ];

  const changeFilters = (patch: Partial<ISportsFilters>) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    if (patch.search !== undefined) {
      window.history.replaceState(null, '', `${getSportsListUrl(next.search)}${window.location.hash}`);
    }
  };

  return (
    <main className="sl-page mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 tablet-md:px-6 tablet-md:py-10">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight tablet-md:text-5xl">Виды спорта</h1>
        <p className="mt-4 max-w-2xl text-lg text-zinc-600">
          Выберите вид спорта, чтобы увидеть мероприятия, организации и терминологию.
        </p>
      </header>
      {isPending && (
        <div role="status" aria-busy="true" aria-label="Загрузка видов спорта" className="flex flex-col gap-6">
          <Skeleton loading className="h-52 w-full rounded-(--sl-radius-card) tablet-md:h-44" />
          <div className="grid gap-5 tablet-sm:grid-cols-2 tablet-lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} loading className="h-40 w-full rounded-(--sl-radius-card)" />
            ))}
          </div>
        </div>
      )}
      {isError && (
        <div className="flex flex-col items-start gap-4">
          <ErrorAlert title="Не удалось загрузить виды спорта" message={getApiErrorMessage(error)} />
          <Button type="button" className={primaryButtonClassName} onPress={() => void refetch()}>
            Попробовать ещё раз
          </Button>
        </div>
      )}
      {!isPending && !isError && (
        <>
          {sports.length > 0 && (
            <section className="flex flex-col gap-5 rounded-3xl bg-accent/10 p-5 tablet-md:p-8">
              <SportsFilters
                filters={filters}
                formats={formats}
                canFilterMine={mineIds.size > 0}
                onChange={changeFilters}
              />
            </section>
          )}

          {!isFiltered && profile.isPending && (
            <div
              role="status"
              aria-busy="true"
              aria-label="Загрузка ваших видов спорта"
              className="flex flex-col gap-3"
            >
              <Skeleton loading className="h-7 w-48 rounded-(--sl-radius-control)" />
              <Skeleton
                loading
                inline
                count={4}
                containerClassName="flex-wrap gap-2"
                className="h-11 w-28 flex-none rounded-full"
              />
            </div>
          )}

          {!isFiltered && !profile.isPending && quickSports.length > 0 && (
            <section aria-labelledby="quick-sports-heading" className="flex flex-col gap-3">
              <h2 id="quick-sports-heading" className="text-xl font-semibold">
                {quickTitle}
              </h2>
              <ul className="flex flex-wrap gap-2">
                {quickSports.map((sport) => (
                  <li key={sport.id}>
                    <TransitionLink
                      href={getSportRoute(sport.id)}
                      className="inline-flex min-h-11 items-center rounded-full border border-zinc-300 bg-background px-5 text-base font-medium hover:border-accent hover:text-accent focus-visible:ring-2 focus-visible:ring-foreground"
                    >
                      {sport.name}
                    </TransitionLink>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {sports.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-zinc-500" role="status">
                {isFiltered
                  ? `Найдено: ${filtered.length} из ${sports.length}`
                  : `Всего видов спорта: ${sports.length}`}
              </p>
            </div>
          )}

          {groups.length > 1 && (
            <nav aria-label="Переход к букве" className="flex flex-wrap gap-1.5">
              {groups.map(({ letter }) => (
                <a
                  key={letter}
                  href={`#sport-letter-${letter}`}
                  className="flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-zinc-300 bg-background px-1 text-sm font-semibold hover:border-accent hover:text-accent focus-visible:ring-2 focus-visible:ring-foreground"
                >
                  {letter}
                </a>
              ))}
            </nav>
          )}

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center">
              <h2 className="text-xl font-semibold">
                {sports.length > 0 && isFiltered ? 'Ничего не найдено' : 'Справочник пока пуст'}
              </h2>
              {sports.length > 0 && isFiltered && (
                <>
                  <p className="mt-2 text-zinc-500">Попробуйте изменить запрос или сбросить фильтры.</p>
                  <Button className="mt-4" variant="secondary" onPress={() => changeFilters(EMPTY_SPORTS_FILTERS)}>
                    Сбросить фильтры
                  </Button>
                </>
              )}
            </div>
          ) : (
            groups.map(({ letter, items }) => (
              <section key={letter} id={`sport-letter-${letter}`} className="flex scroll-mt-20 flex-col gap-4">
                <h2 className="flex items-baseline gap-3 text-2xl font-semibold">
                  {letter}
                  <span className="text-sm font-normal text-zinc-500">{items.length}</span>
                </h2>
                <ul className="grid gap-5 tablet-sm:grid-cols-2 tablet-lg:grid-cols-3">
                  {items.map((sport, index) => (
                    <li key={sport.id}>
                      <SportCard sport={sport} index={index} isMine={mineIds.has(sport.id)} />
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </>
      )}
    </main>
  );
};

export default SportsPageContent;
