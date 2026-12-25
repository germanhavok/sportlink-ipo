'use client';

import { getApiErrorMessage } from '@/shared/api/errors';
import { getSportQueryOptions, parseSportId } from '@/shared/api/sports/api/getSport';
import { getSportTermsQueryOptions } from '@/shared/api/sports/api/getSportTerms';
import { getSportRoute } from '@/shared/lib/constants/routesEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { ArrowLeft } from '@gravity-ui/icons';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'next/navigation';

/** Публичная страница терминов выбранного вида спорта. */
const SportTermsPage = () => {
  const params = useParams<{ id: string }>();
  const sportId = parseSportId(params.id);
  const sport = useQuery({ ...getSportQueryOptions(sportId ?? 0), enabled: sportId !== null });
  const terms = useQuery({ ...getSportTermsQueryOptions(sportId ?? 0), enabled: sportId !== null });
  if (sportId === null) return <main className="sl-page mx-auto px-4 py-8">Вид спорта не найден.</main>;

  return (
    <main className="sl-page sl-page--narrow mx-auto flex w-full flex-col gap-6 px-4 py-8 tablet-md:px-6 tablet-md:py-12">
      <TransitionLink href={getSportRoute(sportId)} className="inline-flex w-fit items-center gap-2 underline">
        <ArrowLeft width={18} height={18} className="shrink-0" aria-hidden="true" />
        Вернуться к виду спорта
      </TransitionLink>
      <h1 className="text-title font-semibold">
        Терминология
        {sport.isPending ? (
          <span role="status" aria-busy="true" className="ml-2 inline-block align-middle">
            <span className="sr-only">Загружаем название вида спорта</span>
            <Skeleton loading inline className="h-8 w-40 rounded-(--sl-radius-control)" />
          </span>
        ) : (
          sport.data && `: ${sport.data.name}`
        )}
      </h1>
      {terms.isPending && (
        <div role="status" aria-busy="true" aria-label="Загружаем терминологию">
          <Skeleton loading count={3} containerClassName="gap-4" className="h-24 w-full rounded-(--sl-radius-inner)" />
        </div>
      )}
      {(sport.isError || terms.isError) && (
        <ErrorAlert
          title="Не удалось загрузить терминологию"
          message={getApiErrorMessage(sport.error ?? terms.error)}
        />
      )}
      {terms.isSuccess && terms.data.length === 0 && (
        <p className="text-body-large text-zinc-600">Терминология пока не добавлена</p>
      )}
      {terms.isSuccess && terms.data.length > 0 && (
        <dl className="flex flex-col gap-4">
          {terms.data.map((term) => (
            <div key={term.id} className="sl-panel">
              <dt className="text-subtitle font-semibold">{term.name}</dt>
              <dd className="mt-2 whitespace-pre-wrap text-body-large">{term.text}</dd>
            </div>
          ))}
        </dl>
      )}
    </main>
  );
};

export default SportTermsPage;
