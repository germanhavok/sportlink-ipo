'use client';

import type { IEvent } from '@/entities/event';
import { useAuthModalStore } from '@/features/auth-modal';
import { EventDiscussion } from '@/features/event-discussion';
import { InvitesBlock } from '@/features/invites';
import {
  ApplicationsList,
  CancelEventModal,
  OrganizerActions,
  OrganizerEventSummary,
  ParticipantsList,
  RemoveBanSection,
  useCancelEventModalStore,
  useOrganizerNow,
} from '@/features/organizer-cabinet';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorMessage, getApiErrorStatus, shouldRetryRequest } from '@/shared/api/errors';
import { getOrganizerErrorMessage } from '@/shared/api/events/model/organizerErrors';
import { eventKeys, getOwnEvent } from '@/shared/api/myEvents';
import { cn } from '@/shared/lib/cn';
import { ERoutesEnum, getMyEventRoute } from '@/shared/lib/constants/routesEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { ErrorScreen } from '@/shared/ui/ErrorScreen';
import { PageMessage } from '@/shared/ui/PageMessage';
import { Skeleton } from '@/shared/ui/Skeleton';
import { ghostButtonClassName, primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { DuplicateEventButton } from '@/widgets/my-events';
import { ArrowLeft } from '@gravity-ui/icons';
import { Alert, Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { ReactNode, useEffect, useRef, useState } from 'react';

const BackToList = () => (
  <TransitionLink href={ERoutesEnum.MyEvents} className={cn(ghostButtonClassName, 'w-fit -ml-4')}>
    <ArrowLeft aria-hidden="true" />
    Мои мероприятия
  </TransitionLink>
);

/** Каркас управления мероприятием: ссылка назад, сводка, действия, список участников. */
const PageSkeleton = () => (
  <div className="flex flex-col gap-8" role="status" aria-busy="true" aria-label="Загрузка мероприятия">
    <span className="sr-only">Загружаем мероприятие…</span>
    <div className="flex flex-col gap-4">
      <Skeleton className="h-12 w-48 rounded-(--sl-radius-control)" />
      <Skeleton className="h-12 w-2/3 rounded-(--sl-radius-control)" />
      <Skeleton className="h-48 w-full rounded-(--sl-radius-card)" />
    </div>
    <Skeleton className="h-12 w-full rounded-(--sl-radius-control) tablet-sm:w-72" />
    <Skeleton className="h-40 w-full rounded-(--sl-radius-card)" />
    <Skeleton className="h-64 w-full rounded-(--sl-radius-card)" />
  </div>
);

const SAVED_NOTICE = 'Изменения сохранены. Участники получат уведомление об изменении.';

export interface IManageEventProps {
  event: IEvent;
  /** Редактор вернул сюда после сохранения: показываем подтверждение, которого уходящая страница показать не успела. */
  justSaved?: boolean;
  /** Блок приглашений по ссылке с историей и отзывом после окончания мероприятия. */
  invitesSlot?: ReactNode;
  /** Кнопка «Повторить мероприятие» (A7) рядом с действиями; доступна и для отменённого. */
  duplicateSlot?: ReactNode;
  /** Исключение и блокировка участников (D9) под списком участников. */
  removeBanSlot?: ReactNode;
}

/** Рендерит управление событием, сообщения участников и обсуждение с сохранением истории после снятия с публикации. */
const ManageEvent = ({ event, justSaved, invitesSlot, duplicateSlot, removeBanSlot }: IManageEventProps) => {
  const now = useOrganizerNow();
  const isPublished = event.status === 'published';
  const [notice, setNotice] = useState(justSaved ? SAVED_NOTICE : '');
  const noticeRef = useRef<HTMLDivElement>(null);

  // Обновление страницы не должно повторять подтверждение
  useEffect(() => {
    if (justSaved) window.history.replaceState(null, '', window.location.pathname);
  }, [justSaved]);

  useEffect(() => {
    if (notice) noticeRef.current?.focus();
  }, [notice]);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <BackToList />
        {notice && (
          <div ref={noticeRef} tabIndex={-1} className="outline-none focus-visible:outline-solid">
            <Alert status="success" role="status">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Description className="text-base">{notice}</Alert.Description>
              </Alert.Content>
            </Alert>
          </div>
        )}
        <OrganizerEventSummary event={event} now={now} />
      </div>
      {(isPublished || duplicateSlot) && (
        <div className="flex flex-col gap-3 tablet-sm:flex-row tablet-sm:items-start">
          <OrganizerActions event={event} now={now} />
          {duplicateSlot}
        </div>
      )}
      {invitesSlot}
      {isPublished && event.registrationMode === 'application' && <ApplicationsList eventId={event.id} event={event} />}
      {isPublished && (
        <div className="flex flex-col gap-4">
          <ParticipantsList eventId={event.id} event={event} />
          {removeBanSlot}
        </div>
      )}
      <EventDiscussion
        eventId={event.id}
        isCancelled={event.status === 'cancelled'}
        isReadOnly={!isPublished}
        organizerUserId={event.organizer.id}
      />
      <CancelEventModal
        event={event}
        onCancelled={() => setNotice('Мероприятие отменено. Участники получат уведомление.')}
      />
    </div>
  );
};

export interface IManageEventPageContentProps {
  eventId: number;
  justSaved?: boolean;
}

const ManageEventPageContent = ({ eventId, justSaved }: IManageEventPageContentProps) => {
  const openAuthModal = useAuthModalStore((store) => store.openWithReturn);
  const closeCancelModal = useCancelEventModalStore((store) => store.close);
  const me = useQuery(getMeQueryOptions());
  const accountId = me.data && me.data.role !== 'admin' ? me.data.id : undefined;
  const own = useQuery({
    queryKey: [...eventKeys.detail(eventId), accountId],
    queryFn: ({ signal }) => getOwnEvent(eventId, signal),
    enabled: accountId !== undefined,
    staleTime: 0,
    refetchInterval: 15_000,
    retry: shouldRetryRequest,
  });

  // Открытая отмена не должна пережить уход со страницы и всплыть на другом мероприятии
  useEffect(() => closeCancelModal, [closeCancelModal]);

  let body: ReactNode;
  if (me.isPending) {
    body = <PageSkeleton />;
  } else if (me.isError) {
    body = <ErrorAlert title="Не удалось проверить аккаунт" message={getApiErrorMessage(me.error)} />;
  } else if (me.data === null) {
    body = (
      <PageMessage
        title="Управление мероприятием"
        description="Войдите в аккаунт, которым вы создали мероприятие, чтобы увидеть заявки и участников."
      >
        <Button
          type="button"
          className={primaryButtonClassName}
          onPress={() => openAuthModal(getMyEventRoute(eventId))}
        >
          Войти
        </Button>
      </PageMessage>
    );
  } else if (accountId === undefined) {
    body = (
      <ErrorScreen
        code="403"
        description="Аккаунт администратора не управляет мероприятиями. Войдите как участник или организация."
      />
    );
  } else if (own.isPending) {
    body = <PageSkeleton />;
  } else if (own.isError) {
    const status = getApiErrorStatus(own.error);
    body =
      status === 403 || status === 404 ? (
        <ErrorScreen
          code="404"
          title="Мероприятие не найдено"
          description="Оно удалено или принадлежит другому аккаунту. Выберите мероприятие из своего списка."
        >
          <TransitionLink href={ERoutesEnum.MyEvents} className={primaryButtonClassName}>
            Мои мероприятия
          </TransitionLink>
        </ErrorScreen>
      ) : (
        <div className="flex flex-col items-start gap-3">
          <ErrorAlert title="Не удалось загрузить мероприятие" message={getOrganizerErrorMessage(own.error, 'load')} />
          <Button type="button" onPress={() => void own.refetch()}>
            Повторить
          </Button>
        </div>
      );
  } else {
    body = (
      <ManageEvent
        event={own.data}
        justSaved={justSaved}
        invitesSlot={<InvitesBlock event={own.data} />}
        duplicateSlot={<DuplicateEventButton event={own.data} className="tablet-sm:w-auto" />}
        removeBanSlot={<RemoveBanSection eventId={own.data.id} event={own.data} />}
      />
    );
  }

  return (
    <main className="sl-page sl-page--narrow mx-auto w-full px-4 py-8 tablet-md:px-6 tablet-md:py-12">{body}</main>
  );
};

export default ManageEventPageContent;
