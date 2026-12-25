'use client';

import { getEventStatusView, type IEvent } from '@/entities/event';
import { useAuthModalStore } from '@/features/auth-modal';
import { EventCandidatesBlock } from '@/features/event-candidates';
import { EventEditorForm, type IEventEditorFormValues } from '@/features/event-editor';
import { saveEvent, type ISaveEventInput } from '@/features/event-editor/model/saveEvent';
import { EVENT_STARTED_HINT, getOrganizerActions } from '@/features/organizer-cabinet';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorDetails, getApiErrorMessage, getApiErrorStatus, shouldRetryRequest } from '@/shared/api/errors';
import { eventKeys, getActivityFormats, getOwnEvent, type IActivityFormatMeta } from '@/shared/api/myEvents';
import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import {
  ERoutesEnum,
  getMyEventRoute,
  getMyEventSavedRoute,
  getPublicEventRoute,
} from '@/shared/lib/constants/routesEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { PageMessage } from '@/shared/ui/PageMessage';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { useTransitionRouter } from '@/shared/ui/TransitionLink/lib/useTransitionRouter';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { getEventEditorUserId } from '../model/getEventEditorUserId';
import { EventEditorWidgetSkeleton } from './EventEditorWidgetSkeleton';

export interface IEventEditorWidgetProps {
  eventId: number;
}

/** Загружает собственное мероприятие участника или одобренной организации, отделяя ошибки доступа от ошибок сети. */
export const EventEditorWidget = ({ eventId }: IEventEditorWidgetProps) => {
  const openLogin = useAuthModalStore((store) => store.open);
  const me = useQuery(getMeQueryOptions());
  const userId = getEventEditorUserId(me.data);
  const own = useQuery({
    queryKey: [...eventKeys.detail(eventId), userId],
    queryFn: ({ signal }) => getOwnEvent(eventId, signal),
    enabled: userId !== undefined && !me.isError,
    retry: shouldRetryRequest,
  });
  const formats = useQuery({
    queryKey: [EQueryEnum.GetActivityFormats],
    queryFn: ({ signal }) => getActivityFormats(signal),
    enabled: userId !== undefined,
    retry: shouldRetryRequest,
    staleTime: 300000,
  });
  if (me.isPending) return <EventEditorWidgetSkeleton />;
  if (me.isError) return <ErrorAlert title="Не удалось проверить аккаунт" message={getApiErrorMessage(me.error)} />;
  if (!me.data)
    return (
      <PageMessage title="Редактирование мероприятия" description="Войдите в аккаунт, создавший мероприятие.">
        <Button onPress={openLogin}>Войти</Button>
      </PageMessage>
    );
  if (userId === undefined)
    return (
      <PageMessage
        title="Редактирование мероприятия недоступно"
        description="Редактировать свои мероприятия могут участники и одобренные организации."
      />
    );
  if (own.isPending || formats.isPending) return <EventEditorWidgetSkeleton />;
  if (own.isError || formats.isError)
    return (
      <div className="flex flex-col gap-4">
        <ErrorAlert
          title={getApiErrorStatus(own.error) === 404 ? 'Мероприятие не найдено' : 'Не удалось загрузить редактор'}
          message={getApiErrorMessage(own.error ?? formats.error)}
        />
        <Button
          onPress={() => {
            void own.refetch();
            void formats.refetch();
          }}
        >
          Повторить
        </Button>
        <TransitionLink href={ERoutesEnum.MyEvents}>Мои мероприятия</TransitionLink>
      </div>
    );
  return <EventSession key={`${userId}:${eventId}`} initialEvent={own.data} userId={userId} formats={formats.data} />;
};

interface IEventSessionProps {
  initialEvent: IEvent;
  userId: number;
  formats: IActivityFormatMeta[];
}

/** Сохраняет ввод при конфликте версии; публикация всегда проходит через сохранение текущей формы. */
const EventSession = ({ initialEvent, userId, formats }: IEventSessionProps) => {
  const queryClient = useQueryClient();
  const router = useTransitionRouter();
  // Момент открытия, а не тикающее время: ввод не должен пропасть, если мероприятие началось за время правки
  const [openedAt] = useState(() => new Date());
  const [event, setEvent] = useState(initialEvent);
  const [error, setError] = useState<{ message: string; details: string[] }>();
  const [blocked, setBlocked] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [notice, setNotice] = useState('');
  const [reloadRevision, setReloadRevision] = useState(0);
  const busy = useRef(false);
  const mutation = useMutation({
    mutationKey: [EMutationEnum.UpdateEvent, EMutationEnum.PublishEvent],
    mutationFn: saveEvent,
    retry: false,
  });
  const cacheEvent = (current: IEvent) => {
    setEvent(current);
    queryClient.setQueryData([...eventKeys.detail(current.id), userId], current);
  };
  const invalidate = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: eventKeys.all }),
      queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetEventsForPeriod] }),
      queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetPublicEvent, event.id] }),
    ]);
  const submit = async (values: IEventEditorFormValues) => {
    if (busy.current || blocked) return;
    busy.current = true;
    setError(undefined);
    setNotice('');
    try {
      const input: ISaveEventInput = { event, values, onSaved: cacheEvent };
      const saved = await mutation.mutateAsync(input);
      cacheEvent(saved);
      await invalidate();
      router.push(getMyEventSavedRoute(saved.id));
    } catch (failure) {
      const status = getApiErrorStatus(failure);
      setError({ message: getApiErrorMessage(failure), details: getApiErrorDetails(failure) });
      setBlocked(status === 412 || status === 428 || status === undefined || status >= 500);
      if (status === 412) setNotice('Версия на сервере изменилась. Ваш ввод сохранён в форме.');
      if (status === undefined || status >= 500)
        setNotice('Результат операции не подтверждён. Перед повтором загрузите актуальное состояние.');
    } finally {
      busy.current = false;
    }
  };
  const reload = async () => {
    if (
      busy.current ||
      !window.confirm('Загрузить актуальное состояние? Несохранённые изменения формы будут заменены данными сервера.')
    )
      return;
    busy.current = true;
    setReloading(true);
    try {
      const current = await queryClient.fetchQuery({
        queryKey: [...eventKeys.detail(event.id), userId],
        queryFn: ({ signal }) => getOwnEvent(event.id, signal),
        staleTime: 0,
      });
      cacheEvent(current);
      setBlocked(false);
      setError(undefined);
      setNotice('Загружено актуальное состояние.');
      setReloadRevision((current) => current + 1);
    } catch (failure) {
      setError({ message: getApiErrorMessage(failure), details: getApiErrorDetails(failure) });
    } finally {
      busy.current = false;
      setReloading(false);
    }
  };
  if (event.status !== 'published')
    return (
      <PageMessage
        title={getEventStatusView(event).text}
        description="Изменять можно только опубликованное мероприятие. Отменённое или снятое модератором вернуть нельзя."
      />
    );
  if (!getOrganizerActions(event, openedAt).canEdit)
    return (
      <PageMessage title="Изменить нельзя" description={EVENT_STARTED_HINT}>
        <TransitionLink href={getMyEventRoute(event.id)} className={primaryButtonClassName}>
          К управлению мероприятием
        </TransitionLink>
      </PageMessage>
    );
  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-zinc-500">{getEventStatusView(event).text}</p>
        <h1 className="break-words text-3xl font-semibold">{event.title}</h1>
      </div>
      {notice && (
        <p role="status" className="rounded-xl bg-accent/10 p-4">
          {notice}
        </p>
      )}
      <EventCandidatesBlock eventId={event.id} />
      {blocked && (
        <Button isPending={reloading} isDisabled={mutation.isPending || reloading} onPress={() => void reload()}>
          Загрузить актуальное состояние
        </Button>
      )}
      <EventEditorForm
        key={`${event.id}:${event.version}:${reloadRevision}`}
        event={event}
        formats={formats}
        isBlocked={blocked || reloading || mutation.isPending}
        onSubmit={submit}
        saveError={error}
        submitLabel="Сохранить изменения"
      />
      <div className="flex flex-wrap gap-3">
        {event.status === 'published' && (
          <TransitionLink href={getPublicEventRoute(event.id)} className={primaryButtonClassName}>
            Открыть в календаре
          </TransitionLink>
        )}
        <TransitionLink href={getMyEventRoute(event.id)} className={secondaryButtonClassName}>
          К управлению мероприятием
        </TransitionLink>
        <TransitionLink href={ERoutesEnum.MyEvents} className={secondaryButtonClassName}>
          Мои мероприятия
        </TransitionLink>
      </div>
    </div>
  );
};
