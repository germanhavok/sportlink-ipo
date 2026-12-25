'use client';

import { EVENT_FORMAT_LABELS, REGISTRATION_MODE_LABELS, type IEvent } from '@/entities/event';
import { IActivityFormatMeta } from '@/shared/api/myEvents';
import { getSpecialGroupsQueryOptions } from '@/shared/api/special-groups';
import { getSportsQueryOptions } from '@/shared/api/sports/api/getSports';
import { cn } from '@/shared/lib/cn';
import { getBrowserTimeZone } from '@/shared/lib/event-time';
import { getEventInputTimeZone } from '@/shared/lib/zoned-input';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { useBrowserTimeZone } from '@/shared/ui/EventTime';
import { FormTextAreaInput } from '@/shared/ui/form/ui/TextAreaInput';
import { FormTextInput } from '@/shared/ui/form/ui/TextInput';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Alert, Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { ReactNode, useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { EVENT_EDITOR_LIMITS } from '../model/limits';
import { getLockedEventFields, getLockedFormPatch } from '../model/lockedFields';
import { eventEditorFormResolver, eventToFormValues } from '../model/schema';
import { eventEditorFormInitialValues, type IEventEditorFormValues } from '../model/transforms';
import type { ISaveError } from '../model/types';
import { FormSelectField } from './FormSelectField';

export interface IEventEditorFormProps {
  formats: IActivityFormatMeta[];
  event?: IEvent;
  isFormatsLoading?: boolean;
  onSubmit: (values: IEventEditorFormValues) => Promise<unknown>;
  onCancel?: () => void;
  onPublish?: (values: IEventEditorFormValues) => Promise<unknown>;
  isBlocked?: boolean;
  saveError?: ISaveError;
  submitLabel: string;
}

const LOCKED_DESCRIPTION = 'Задано справочником — организатор не меняет.';

const CONTROL_RADIUS = 'rounded-(--sl-radius-control)';

interface IFieldSkeletonProps {
  /** Высота контроля: `h-11` для однострочного поля, больше — для многострочного. */
  controlClassName?: string;
  hasDescription?: boolean;
  className?: string;
}

/** Заготовка поля формы (подпись, контроль, подсказка) в размерах `FormSelectField`/`FormTextInput`. */
const FieldSkeleton = ({ controlClassName = 'h-11', hasDescription = false, className }: IFieldSkeletonProps) => (
  <div className={cn('flex flex-col gap-1.5', className)}>
    <Skeleton className="h-5 w-40 max-w-full rounded-md" />
    <Skeleton className={cn('w-full', CONTROL_RADIUS, controlClassName)} />
    {hasDescription && <Skeleton className="h-4 w-64 max-w-full rounded-md" />}
  </div>
);

/** Заготовка раздела формы: заголовок и поля. */
const SectionSkeleton = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-col gap-4">
    <Skeleton className="h-6 w-44 max-w-full rounded-md" />
    {children}
  </div>
);

/** Заготовка всей формы редактора, пока определяется часовой пояс браузера. */
export const EventEditorFormSkeleton = () => (
  <div className="flex flex-col gap-8" role="status" aria-label="Загружаем редактор мероприятия">
    <SectionSkeleton>
      <FieldSkeleton />
      <FieldSkeleton hasDescription />
      <FieldSkeleton />
      <FieldSkeleton controlClassName="h-40" hasDescription />
      <FieldSkeleton />
    </SectionSkeleton>
    <SectionSkeleton>
      <FieldSkeleton />
      <FieldSkeleton />
      <div className="grid grid-cols-1 gap-4 tablet-sm:grid-cols-2">
        <FieldSkeleton />
        <FieldSkeleton />
      </div>
      <FieldSkeleton />
      <FieldSkeleton />
    </SectionSkeleton>
    <SectionSkeleton>
      <div className="grid grid-cols-1 gap-4 tablet-sm:grid-cols-2">
        <FieldSkeleton />
        <FieldSkeleton />
      </div>
      <FieldSkeleton controlClassName="h-28" />
    </SectionSkeleton>
    <SectionSkeleton>
      <div className="grid grid-cols-1 gap-4 tablet-sm:grid-cols-2">
        <FieldSkeleton />
        <FieldSkeleton />
      </div>
    </SectionSkeleton>
    <Skeleton className={cn('h-11 w-full tablet-sm:w-56', CONTROL_RADIUS)} />
    <span className="sr-only">Загружаем редактор мероприятия</span>
  </div>
);

/** Форма редактора мероприятия: формат, спорт, расписание, лимиты по формату, возраст. */
const EventEditorFormContent = ({
  formats,
  event,
  isFormatsLoading = false,
  onSubmit,
  onCancel,
  onPublish,
  isBlocked = false,
  saveError,
  submitLabel,
}: IEventEditorFormProps) => {
  const specialGroupsQuery = useQuery(getSpecialGroupsQueryOptions());
  const specialGroups = specialGroupsQuery.data ?? [];
  const sportsQuery = useQuery(getSportsQueryOptions());
  const sports = sportsQuery.data ?? [];
  const browserTimeZone = useBrowserTimeZone();
  const timeZone = getEventInputTimeZone(event?.locationType, browserTimeZone ?? getBrowserTimeZone());

  const {
    control,
    reset,
    handleSubmit,
    setValue,
    formState: { isSubmitting, isDirty },
  } = useForm<IEventEditorFormValues>({
    defaultValues: event ? eventToFormValues(event, timeZone) : eventEditorFormInitialValues,
    resolver: eventEditorFormResolver(formats, timeZone),
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  useEffect(() => {
    if (event && browserTimeZone) reset(eventToFormValues(event, timeZone));
  }, [event, browserTimeZone, timeZone, reset]);

  const sportId = useWatch({ control, name: 'sportId' });
  const locked = getLockedEventFields(sports.find((sport) => String(sport.id) === sportId));
  const format = useWatch({ control, name: 'format' });
  const formatMeta = formats.find((item) => item.format === format);
  const allowedModes = formatMeta?.allowedModes ?? formats.flatMap((item) => item.allowedModes);
  const modeOptions = (['free', 'application'] as const)
    .filter((mode) => allowedModes.includes(mode))
    .map((mode) => ({ value: mode, label: REGISTRATION_MODE_LABELS[mode] }));

  useEffect(() => {
    if (!isDirty) return;
    const preventLoss = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    const confirmNavigation = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.target === '_blank' ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        link.href === window.location.href
      )
        return;
      if (!window.confirm('Покинуть страницу? Несохранённые изменения формы будут потеряны.')) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', preventLoss);
    document.addEventListener('click', confirmNavigation, true);
    return () => {
      window.removeEventListener('beforeunload', preventLoss);
      document.removeEventListener('click', confirmNavigation, true);
    };
  }, [isDirty]);

  const submit = handleSubmit(async (values, event) => {
    const nativeEvent = event?.nativeEvent;
    const publish =
      nativeEvent instanceof SubmitEvent &&
      nativeEvent.submitter instanceof HTMLButtonElement &&
      nativeEvent.submitter.value === 'publish';
    if (publish && onPublish) await onPublish(values);
    else await onSubmit(values);
  });

  return (
    <form className="flex flex-col gap-8" onSubmit={submit} noValidate>
      {saveError && (
        <ErrorAlert title="Не удалось завершить действие" message={saveError.message} details={saveError.details} />
      )}

      <fieldset disabled={isSubmitting || isBlocked} className="flex flex-col gap-4">
        <legend className="text-subtitle font-semibold text-foreground">Основное</legend>
        {sportsQuery.isPending ? (
          <div role="status" aria-label="Загружаем виды спорта">
            <FieldSkeleton />
          </div>
        ) : (
          <FormSelectField<IEventEditorFormValues>
            control={control}
            name="sportId"
            label="Вид спорта"
            placeholder="Выберите вид спорта"
            disabled={sportsQuery.isError}
            onFieldChange={(value) => {
              const sport = sports.find((item) => String(item.id) === value);
              if (!sport) return undefined;
              if (!format) {
                setValue('format', sport.defaultFormat, { shouldDirty: true });
                const mode = formats.find((item) => item.format === sport.defaultFormat)?.allowedModes[0];
                if (mode) setValue('registrationMode', mode, { shouldDirty: true });
              }
              // Закреплённое справочником всегда берётся из шаблона, что бы ни стояло в форме
              for (const [field, fieldValue] of Object.entries(getLockedFormPatch(sport))) {
                setValue(field as keyof IEventEditorFormValues, fieldValue, { shouldDirty: true });
              }
              return undefined;
            }}
            options={sports.map((sport) => ({ value: String(sport.id), label: sport.name }))}
          />
        )}
        {sportsQuery.isError && (
          <ErrorAlert title="Не удалось загрузить виды спорта" message="Проверьте подключение и попробуйте ещё раз." />
        )}
        {specialGroupsQuery.isPending ? (
          <div role="status" aria-label="Загружаем группы">
            <FieldSkeleton hasDescription />
          </div>
        ) : (
          <FormSelectField<IEventEditorFormValues>
            control={control}
            name="specialGroupId"
            label="Подходит для… (необязательно)"
            description="Выберите одну группу, для которой адаптировано мероприятие. Его увидят все."
            isLocked={specialGroupsQuery.isError}
            options={[
              { value: 'none', label: 'Без специальной пометки' },
              ...specialGroups.map((group) => ({ value: String(group.id), label: group.name })),
              ...(event?.specialGroup && !specialGroups.some((group) => group.id === event.specialGroupId)
                ? [{ value: String(event.specialGroup.id), label: `${event.specialGroup.name} (архивная — сохранена)` }]
                : []),
            ]}
            onFieldChange={(value) => {
              if (value === 'none') setValue('specialGroupId', '', { shouldDirty: true });
              return undefined;
            }}
          />
        )}
        {specialGroupsQuery.isError && (
          <ErrorAlert
            title="Не удалось загрузить группы"
            message="Обновите страницу, чтобы выбрать группу. Сохранённая пометка останется."
          />
        )}
        <FormTextInput<IEventEditorFormValues>
          control={control}
          name="title"
          label="Название"
          placeholder="Например, вечерняя игра в шахматы"
        />
        <FormTextAreaInput<IEventEditorFormValues>
          control={control}
          name="description"
          label="Описание"
          placeholder="Расскажите, что произойдёт на мероприятии и кто может присоединиться"
          description={`До ${EVENT_EDITOR_LIMITS.descriptionMax} символов.`}
          rows={6}
        />
        <FormTextInput<IEventEditorFormValues>
          control={control}
          name="location"
          label="Место проведения"
          placeholder="Например, парк Горького, у главного входа"
        />
      </fieldset>

      <fieldset disabled={isSubmitting || isBlocked} className="flex flex-col gap-4">
        <legend className="text-subtitle font-semibold text-foreground">Формат участия</legend>
        {isFormatsLoading ? (
          <div role="status" aria-label="Загружаем форматы">
            <FieldSkeleton />
          </div>
        ) : (
          <FormSelectField<IEventEditorFormValues>
            control={control}
            name="format"
            label="Формат"
            placeholder="Выберите формат"
            isLocked={locked.includes('format')}
            description={locked.includes('format') ? LOCKED_DESCRIPTION : undefined}
            onFieldChange={(value) => {
              const next = formats.find((item) => item.format === value);
              if (next) setValue('registrationMode', next.allowedModes[0] ?? '', { shouldDirty: true });
              if (value === 'team') {
                setValue('minParticipants', '', { shouldDirty: true });
                setValue('maxParticipants', '', { shouldDirty: true });
              }
              return undefined;
            }}
            options={formats.map((item) => ({
              value: item.format,
              label: EVENT_FORMAT_LABELS[item.format],
            }))}
          />
        )}
        {format === 'team' && (
          <Alert status="accent">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Description className="text-base">
                Командный формат работает только по заявкам: участники подают заявку на всю команду, индивидуальные
                лимиты не нужны.
              </Alert.Description>
            </Alert.Content>
          </Alert>
        )}
        {isFormatsLoading ? (
          <div role="status" aria-label="Загружаем режимы записи">
            <FieldSkeleton hasDescription />
          </div>
        ) : (
          <FormSelectField<IEventEditorFormValues>
            control={control}
            name="registrationMode"
            label="Режим записи"
            placeholder="Выберите режим записи"
            options={modeOptions}
            isLocked={locked.includes('registrationMode')}
            description={
              locked.includes('registrationMode')
                ? LOCKED_DESCRIPTION
                : formatMeta
                  ? undefined
                  : 'Часть режимов доступна только для определённых форматов.'
            }
          />
        )}
        <div className="grid grid-cols-1 gap-4 tablet-sm:grid-cols-2">
          <FormTextInput<IEventEditorFormValues>
            control={control}
            name="minParticipants"
            label="Минимум участников"
            placeholder={format === 'team' ? 'Не используется для команд' : 'Например, 2'}
            inputMode="numeric"
            disabled={format === 'team'}
          />
          <FormTextInput<IEventEditorFormValues>
            control={control}
            name="maxParticipants"
            label="Максимум участников"
            placeholder={format === 'team' ? 'Не используется для команд' : 'Например, 10'}
            inputMode="numeric"
            disabled={format === 'team'}
          />
        </div>
        {format === 'head_to_head' && (
          <p className="text-base text-zinc-600">
            Для формата «один на один / пара на пару» — от 2 до 4 участников и обязательный уровень.
          </p>
        )}
        <FormTextInput<IEventEditorFormValues>
          control={control}
          name="skillLevel"
          label="Уровень участников"
          placeholder="Например, начинающий"
          description={format === 'head_to_head' ? 'Обязателен для этого формата.' : undefined}
        />
        <FormTextInput<IEventEditorFormValues>
          control={control}
          name="hostName"
          label="Ведущий"
          placeholder="Имя ведущего или тренера"
          description={format === 'coached_session' ? 'Обязателен для занятия с ведущим.' : undefined}
        />
      </fieldset>

      <fieldset disabled={isSubmitting || isBlocked} className="flex flex-col gap-4">
        <legend className="text-subtitle font-semibold text-foreground">Расписание</legend>
        <p className="text-sm text-zinc-600">Время вводится в вашем часовом поясе.</p>
        <div className="grid grid-cols-1 gap-4 tablet-sm:grid-cols-2">
          <FormTextInput<IEventEditorFormValues>
            control={control}
            name="startsAt"
            label="Начало"
            type="datetime-local"
            step="any"
            autoComplete="off"
          />
          <FormTextInput<IEventEditorFormValues>
            control={control}
            name="endsAt"
            label="Окончание (необязательно)"
            type="datetime-local"
            step="any"
            autoComplete="off"
          />
        </div>
        <FormTextAreaInput<IEventEditorFormValues>
          control={control}
          name="conditions"
          label="Условия участия (необязательно)"
          placeholder="Что взять с собой, как подготовиться, особые условия"
          rows={4}
        />
      </fieldset>

      <fieldset disabled={isSubmitting || isBlocked} className="flex flex-col gap-4">
        <legend className="text-subtitle font-semibold text-foreground">Возраст</legend>
        <div className="grid grid-cols-1 gap-4 tablet-sm:grid-cols-2">
          <FormTextInput<IEventEditorFormValues>
            control={control}
            name="minAge"
            label="Минимальный возраст (необязательно)"
            placeholder="Например, 12"
            inputMode="numeric"
            isLocked={locked.includes('minAge')}
            description={locked.includes('minAge') ? LOCKED_DESCRIPTION : undefined}
          />
          <FormTextInput<IEventEditorFormValues>
            control={control}
            name="maxAge"
            label="Максимальный возраст (необязательно)"
            placeholder="Например, 60"
            inputMode="numeric"
            isLocked={locked.includes('maxAge')}
            description={locked.includes('maxAge') ? LOCKED_DESCRIPTION : undefined}
          />
        </div>
      </fieldset>

      <div className="flex flex-col gap-3 tablet-sm:flex-row">
        <Button
          type="submit"
          isPending={isSubmitting}
          isDisabled={isSubmitting || isBlocked || isFormatsLoading || sportsQuery.isError || sportsQuery.isPending}
          className={cn(primaryButtonClassName, 'w-full tablet-sm:w-auto')}
        >
          {submitLabel}
        </Button>
        {onPublish && (
          <Button
            type="submit"
            name="intent"
            value="publish"
            isDisabled={isSubmitting || isBlocked || isFormatsLoading || sportsQuery.isError || sportsQuery.isPending}
          >
            Сохранить и опубликовать
          </Button>
        )}
        {onCancel && (
          <Button
            type="button"
            className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto')}
            onPress={onCancel}
            isDisabled={isSubmitting}
          >
            Отменить
          </Button>
        )}
      </div>
    </form>
  );
};

/** Открывает редактор после определения пояса браузера, исключая серверный пояс из начальных значений даты. */
export const EventEditorForm = (props: IEventEditorFormProps) => {
  const timeZone = useBrowserTimeZone();
  return timeZone ? <EventEditorFormContent key={timeZone} {...props} /> : <EventEditorFormSkeleton />;
};
