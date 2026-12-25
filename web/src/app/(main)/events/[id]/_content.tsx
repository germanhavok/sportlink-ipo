'use client';

import { EventDiscussion } from '@/features/event-discussion';
import { ParticipationBlock } from '@/features/event-participation';
import { getApiErrorMessage, getApiErrorStatus } from '@/shared/api/errors';
import { getPublicEventQueryOptions } from '@/shared/api/getPublicEvent';
import { ERoutesEnum, getEventRoute } from '@/shared/lib/constants/routesEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { PageMessage } from '@/shared/ui/PageMessage';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { EventDetails } from '@/widgets/event-details';
import { ArrowLeft } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { EventNotFoundMessage } from './_notFoundMessage';

/** Каркас карточки мероприятия: заголовок, строка метаданных, основной блок и блок записи. */
const EventPageSkeleton = () => (
  <div className="flex flex-col gap-6" role="status" aria-busy="true" aria-label="Загрузка страницы мероприятия">
    <span className="sr-only">Загружаем мероприятие…</span>
    <div className="flex flex-col gap-3">
      <Skeleton className="h-5 w-1/4 rounded-(--sl-radius-control)" />
      <Skeleton className="h-10 w-2/3 rounded-(--sl-radius-control)" />
      <Skeleton className="h-6 w-1/2 rounded-(--sl-radius-control)" />
    </div>
    <Skeleton className="h-80 w-full rounded-(--sl-radius-card)" />
    <Skeleton className="h-40 w-full rounded-(--sl-radius-card)" />
  </div>
);

export interface IPublicEventPageContentProps {
  eventId: number;
  /** ISO-момент запроса с сервера для блоков, зависящих от времени. */
  now: string;
  publishedNotice?: boolean;
}

const PublicEventPageContent = ({ eventId, now, publishedNotice = false }: IPublicEventPageContentProps) => {
  const { data: event, isPending, isError, error, refetch } = useQuery(getPublicEventQueryOptions(eventId));
  const searchParams = useSearchParams();
  const from = searchParams.get('from');
  const returnTo =
    from === ERoutesEnum.Events || from?.startsWith(`${ERoutesEnum.Events}?`) ? from : ERoutesEnum.Events;

  const renderContent = () => {
    if (isPending) {
      return <EventPageSkeleton />;
    }

    if (isError) {
      if (getApiErrorStatus(error) === 404) {
        return <EventNotFoundMessage />;
      }

      return (
        <PageMessage title="Страница мероприятия" description="Не получилось загрузить данные.">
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
      <article className="flex flex-col gap-6">
        {publishedNotice && (
          <p role="status" className="rounded-xl bg-accent px-4 py-3 text-base font-medium text-accent-foreground">
            Опубликовано новое мероприятие
          </p>
        )}
        <EventDetails
          event={event}
          now={now}
          registrationSlot={<ParticipationBlock event={event} now={new Date(now)} returnTo={getEventRoute(eventId)} />}
          discussionSlot={
            <EventDiscussion
              eventId={event.id}
              isCancelled={event.status === 'cancelled'}
              organizerUserId={event.organizer.id}
            />
          }
        />
      </article>
    );
  };

  return (
    <main className="sl-page mx-auto flex w-full flex-col gap-6 px-4 py-8 tablet-md:px-6 tablet-md:py-12">
      <TransitionLink
        href={returnTo}
        className="-my-2.5 inline-flex min-h-11 w-fit items-center gap-2 text-base font-medium text-foreground underline-offset-4 hover:underline"
      >
        <ArrowLeft width={18} height={18} aria-hidden="true" />
        Все мероприятия
      </TransitionLink>
      {renderContent()}
    </main>
  );
};

export default PublicEventPageContent;
