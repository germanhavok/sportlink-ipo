'use client';

import { getApiErrorMessage } from '@/shared/api/errors';
import { getPostDuplicateEventMutationOptions } from '@/shared/api/events/api/postDuplicateEvent';
import { getPostDuplicateEventSeriesMutationOptions } from '@/shared/api/events/api/postDuplicateEventSeries';
import { eventKeys } from '@/shared/api/myEvents';
import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { ERoutesEnum, getEventRoute } from '@/shared/lib/constants/routesEnum';
import { getBrowserTimeZone } from '@/shared/lib/event-time';
import { getEventInputTimeZone } from '@/shared/lib/zoned-input';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { EventTime, useBrowserTimeZone } from '@/shared/ui/EventTime';
import { FormDateTime } from '@/shared/ui/form/ui/FormDateTime';
import { FormSelect } from '@/shared/ui/form/ui/FormSelect';
import { FormToggle } from '@/shared/ui/form/ui/FormToggle';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { useTransitionRouter } from '@/shared/ui/TransitionLink/lib/useTransitionRouter';
import { Button, Modal } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
  getRepeatStartsAt,
  getWeeklyStartsAt,
  toDuplicateEventBody,
  type IDuplicateEventSource,
} from '../model/schedule';
import { duplicateEventSchema, type IDuplicateEventValues } from '../model/schema';
import { useDuplicateEventStore } from '../model/store';

/** Рендерит разовый или еженедельный повтор с предпросмотром дат и безопасной повторной отправкой серии. */
const DuplicateEventForm = ({ event, close }: { event: IDuplicateEventSource; close: () => void }) => {
  const router = useTransitionRouter();
  const browserTimeZone = useBrowserTimeZone();
  const queryClient = useQueryClient();
  const duplication = useMutation(getPostDuplicateEventMutationOptions());
  const seriesDuplication = useMutation(getPostDuplicateEventSeriesMutationOptions());
  const requestRef = useRef<{ fingerprint: string; requestId: string } | null>(null);
  const [createdSeries, setCreatedSeries] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [initialNow] = useState(() => Date.now());
  const presets = ([1, 2] as const).map((weeks) => ({
    weeks,
    startsAt: getRepeatStartsAt(event.startsAt, weeks, event.locationType, browserTimeZone ?? getBrowserTimeZone()),
  }));
  const { control, handleSubmit, setValue, formState } = useForm<IDuplicateEventValues>({
    defaultValues: {
      startsAt: presets.find((preset) => Date.parse(preset.startsAt) > initialNow)?.startsAt ?? '',
      weekly: false,
      count: '4',
    },
    resolver: zodResolver(duplicateEventSchema),
    mode: 'onTouched',
  });
  const weekly = useWatch({ control, name: 'weekly' });
  const count = useWatch({ control, name: 'count' });
  const startsAt = useWatch({ control, name: 'startsAt' });
  const dates = weekly
    ? getWeeklyStartsAt(startsAt, Number(count), event.locationType, browserTimeZone ?? getBrowserTimeZone())
    : [];
  const isSubmitting = formState.isSubmitting;
  const onSubmit = (formEvent: FormEvent<HTMLFormElement>) =>
    handleSubmit(async ({ startsAt, weekly, count }) => {
      setError(null);
      try {
        let createdId: number | undefined;
        let createdCount = 0;
        if (weekly) {
          const starts = getWeeklyStartsAt(
            startsAt,
            Number(count),
            event.locationType,
            browserTimeZone ?? getBrowserTimeZone(),
          );
          if (starts.length !== Number(count)) {
            setError('Одна из дат недоступна в выбранном часовом поясе. Выберите другое время.');
            return;
          }
          const fingerprint = JSON.stringify(starts);
          if (requestRef.current?.fingerprint !== fingerprint)
            requestRef.current = { fingerprint, requestId: crypto.randomUUID() };
          const created = await seriesDuplication.mutateAsync({
            id: event.id,
            body: { startsAt: starts, requestId: requestRef.current.requestId },
          });
          createdCount = created.length;
        } else {
          const created = await duplication.mutateAsync({ id: event.id, body: toDuplicateEventBody(event, startsAt) });
          createdId = created.id;
        }
        for (const queryKey of [
          eventKeys.all,
          [EQueryEnum.GetPublicEvents],
          [EQueryEnum.GetEventsForPeriod],
          [EQueryEnum.GetOrganizationEvents],
          [EQueryEnum.GetRecommendedEvents],
        ]) {
          void queryClient.invalidateQueries({ queryKey });
        }
        if (weekly) setCreatedSeries(createdCount);
        else if (createdId !== undefined) {
          close();
          router.push(`${getEventRoute(createdId)}?published=1`);
        }
      } catch (error) {
        setError(getApiErrorMessage(error));
      }
    })(formEvent);

  if (createdSeries !== null)
    return (
      <div className="flex flex-col gap-5">
        <p role="status" className="text-body-large">
          Опубликовано мероприятий: {createdSeries}.
        </p>
        <p className="text-base text-zinc-600">
          Все даты доступны в календаре. Редактировать и отменять каждый повтор можно отдельно.
        </p>
        <TransitionLink href={ERoutesEnum.MyEvents} className={primaryButtonClassName} onClick={close}>
          К моим мероприятиям
        </TransitionLink>
        <Button type="button" className={secondaryButtonClassName} onPress={close}>
          Закрыть
        </Button>
      </div>
    );

  return (
    <form noValidate className="flex flex-col gap-5" onSubmit={(event) => void onSubmit(event)}>
      <p className="text-body-large wrap-break-word">{event.title}</p>
      <p className="text-base text-zinc-600">
        Настройки и длительность сохранятся. Записи участников и обсуждение не переносятся.
      </p>
      <div className="flex flex-col gap-2">
        <p className="text-base text-zinc-600">
          От исходной даты: <EventTime startsAt={event.startsAt} locationType={event.locationType} />
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Повторить через одну или две недели">
          {presets.map(({ weeks, startsAt }) => (
            <Button
              key={weeks}
              type="button"
              variant="secondary"
              className="min-h-12 text-base"
              isDisabled={isSubmitting || Date.parse(startsAt) <= initialNow || !startsAt}
              onPress={() => setValue('startsAt', startsAt, { shouldValidate: true, shouldDirty: true })}
            >
              {weeks === 1 ? 'Через неделю' : 'Через 2 недели'}
            </Button>
          ))}
        </div>
      </div>
      <FormDateTime<IDuplicateEventValues>
        timeZone={getEventInputTimeZone(event.locationType, browserTimeZone ?? getBrowserTimeZone())}
        name="startsAt"
        control={control}
        label={weekly ? 'Дата и время первого повтора' : 'Новая дата и время'}
        description={
          weekly ? 'Все повторы опубликуются сразу, с интервалом в неделю.' : 'Новое мероприятие опубликуется сразу.'
        }
        minNow
      />
      <FormToggle<IDuplicateEventValues>
        control={control}
        name="weekly"
        label="Повторять каждую неделю"
        description="Каждый повтор — отдельное мероприятие со своей записью участников."
      />
      {weekly && (
        <>
          <FormSelect<IDuplicateEventValues>
            control={control}
            name="count"
            label="Количество новых мероприятий"
            description="От 2 до 12, включая первый повтор. Исходное мероприятие не учитывается."
            options={Array.from({ length: 11 }, (_, index) => ({ value: String(index + 2), label: String(index + 2) }))}
            searchable={false}
          />
          {dates.length > 0 ? (
            <div className="flex flex-col gap-2">
              <p className="text-base font-medium">Даты повторов</p>
              <ul className="max-h-48 list-disc overflow-y-auto ps-5 text-base">
                {dates.map((date) => (
                  <li key={date}>
                    <EventTime startsAt={date} locationType={event.locationType} />
                  </li>
                ))}
              </ul>
              <p className="text-base text-zinc-600">Изменение или отмена одного повтора не затронет остальные.</p>
            </div>
          ) : (
            startsAt && (
              <ErrorAlert
                title="Не удалось рассчитать даты"
                message="Одна из дат недоступна в выбранном часовом поясе. Выберите другое время."
              />
            )
          )}
        </>
      )}
      {error && <ErrorAlert title="Не удалось повторить мероприятие" message={error} />}
      <div className="flex flex-col gap-3 mobile-lg:flex-row">
        <Button type="submit" className={primaryButtonClassName} isPending={isSubmitting} isDisabled={isSubmitting}>
          {isSubmitting ? 'Публикуем…' : weekly ? `Опубликовать: ${count}` : 'Повторить мероприятие'}
        </Button>
        <Button type="button" className={secondaryButtonClassName} isDisabled={isSubmitting} onPress={close}>
          Отмена
        </Button>
      </div>
    </form>
  );
};

/** Скелетон формы, пока браузер ещё не сообщил часовой пояс: высоты совпадают с полями готовой формы. */
const DuplicateEventFormSkeleton = () => (
  <div role="status" aria-busy="true" aria-label="Готовим форму повтора" className="flex flex-col gap-5">
    <Skeleton loading containerClassName="w-3/4" className="h-7 rounded-lg" />
    <Skeleton loading count={2} containerClassName="gap-2" className="h-5 w-full rounded-lg" />
    <div className="flex flex-wrap gap-2">
      <Skeleton loading containerClassName="w-40 max-w-full" className="h-12 rounded-(--sl-radius-control)" />
      <Skeleton loading containerClassName="w-40 max-w-full" className="h-12 rounded-(--sl-radius-control)" />
    </div>
    <Skeleton loading className="h-14 w-full rounded-(--sl-radius-control)" />
    <Skeleton loading className="h-12 w-full rounded-(--sl-radius-control)" />
    <div className="flex flex-col gap-3 mobile-lg:flex-row">
      <Skeleton loading containerClassName="w-full mobile-lg:w-60" className="h-13 rounded-[15px]" />
      <Skeleton loading containerClassName="w-full mobile-lg:w-32" className="h-13 rounded-[15px]" />
    </div>
    <span className="sr-only">Готовим форму повтора…</span>
  </div>
);

/** Рендерит выбор новой даты для копии встречи; защищает незавершённую публикацию от закрытия окна. */
export const DuplicateEventModal = () => {
  const timeZone = useBrowserTimeZone();
  const event = useDuplicateEventStore((store) => store.event);
  const close = useDuplicateEventStore((store) => store.close);
  const isSubmitting = useIsMutating({ mutationKey: [EMutationEnum.DuplicateEvent] }) > 0;

  return (
    <Modal.Root isOpen={event !== undefined} onOpenChange={(open) => !open && !isSubmitting && close()}>
      <Modal.Backdrop
        className="bg-foreground/30"
        isDismissable={!isSubmitting}
        isKeyboardDismissDisabled={isSubmitting}
      >
        <Modal.Container placement="center">
          <Modal.Dialog className="flex max-h-[calc(100dvh-2rem)] w-full max-w-140 flex-col rounded-xl bg-background p-6 tablet-md:p-8">
            <Modal.Header>
              <Modal.Heading className="text-subtitle font-semibold text-foreground">
                Повторить мероприятие
              </Modal.Heading>
            </Modal.Header>
            <Modal.Body className="mt-5 overflow-y-auto">
              {event &&
                (timeZone ? (
                  <DuplicateEventForm key={`${event.id}:${timeZone}`} event={event} close={close} />
                ) : (
                  <DuplicateEventFormSkeleton />
                ))}
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal.Root>
  );
};
