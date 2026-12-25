'use client';

import { EVENT_FORMAT_LABELS } from '@/entities/event';
import { getApiErrorMessage, getApiErrorStatus } from '@/shared/api/errors';
import { getSportQueryOptions } from '@/shared/api/sports/api/getSport';
import { cn } from '@/shared/lib/cn';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { PageMessage } from '@/shared/ui/PageMessage';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { ArrowLeft } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { ReactNode } from 'react';
import { SportEvents } from './_events';
import { SportNotFoundMessage } from './_notFoundMessage';

interface IDetailsRowProps {
  term: string;
  children: ReactNode;
}

const DetailsRow = ({ term, children }: IDetailsRowProps) => (
  <div className="flex flex-col gap-1 tablet-md:grid tablet-md:grid-cols-[12rem_1fr] tablet-md:gap-6">
    <dt className="text-base font-semibold text-zinc-600">{term}</dt>
    <dd className="min-w-0 text-body-large wrap-break-word text-foreground">{children}</dd>
  </div>
);

export interface ISportPageContentProps {
  sportId: number;
}

/** Рендерит сведения о виде спорта и список его предстоящих мероприятий. */
const SportPageContent = ({ sportId }: ISportPageContentProps) => {
  const { data: sport, isPending, isError, error, refetch } = useQuery(getSportQueryOptions(sportId));

  const renderContent = () => {
    if (isPending) {
      return (
        <div className="flex flex-col gap-4" role="status" aria-busy="true" aria-label="Загрузка страницы вида спорта">
          <Skeleton loading className="h-10 w-2/3 rounded-lg" />
          <Skeleton loading className="h-40 w-full rounded-xl" />
        </div>
      );
    }

    if (isError) {
      if (getApiErrorStatus(error) === 404) {
        return <SportNotFoundMessage />;
      }

      return (
        <PageMessage title="Страница вида спорта" description="Не получилось загрузить данные.">
          <div className="flex w-full flex-col items-start gap-4">
            <ErrorAlert message={getApiErrorMessage(error)} />
            <Button type="button" className={primaryButtonClassName} onPress={() => void refetch()}>
              Попробовать ещё раз
            </Button>
          </div>
        </PageMessage>
      );
    }

    return (
      <>
        <article className="flex flex-col gap-6">
          <h1 className="text-title font-semibold wrap-break-word text-foreground">{sport.name}</h1>
          <TransitionLink
            href={`${ERoutesEnum.Sports}/${sport.id}/terms`}
            className={cn(secondaryButtonClassName, 'w-fit')}
          >
            Терминология
          </TransitionLink>
          <div className="rounded-xl bg-background p-5 tablet-md:p-8">
            <dl className="flex flex-col gap-5">
              <DetailsRow term="Формат по умолчанию">{EVENT_FORMAT_LABELS[sport.defaultFormat]}</DetailsRow>
              <DetailsRow term="В справочнике">
                {sport.isSystem ? 'Основной вид спорта' : 'Добавлен организатором'}
              </DetailsRow>
            </dl>
          </div>
        </article>
        <SportEvents sportId={sport.id} />
      </>
    );
  };

  return (
    <main className="sl-page mx-auto flex w-full flex-col gap-6 px-4 py-8 tablet-md:px-6 tablet-md:py-12">
      <TransitionLink
        href={ERoutesEnum.Sports}
        className="inline-flex w-fit items-center gap-2 text-base font-medium text-foreground underline-offset-4 hover:underline"
      >
        <ArrowLeft width={18} height={18} aria-hidden="true" />
        Все виды спорта
      </TransitionLink>
      {renderContent()}
    </main>
  );
};

export default SportPageContent;
