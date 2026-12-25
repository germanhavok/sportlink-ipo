'use client';

import { LOCATION_TYPE_LABELS } from '@/entities/event';
import {
  applySoftDefaults,
  applyTemplate,
  createEventWizardSchema,
  EVENT_WIZARD_STEP_FIELDS,
  EVENT_WIZARD_STEP_TITLES,
  EVENT_WIZARD_STEPS,
  eventWizardInitialValues,
  getBlockIssues,
  getFirstInvalidStep,
  isFieldLocked,
  isStepValid,
  toCreateEventDto,
  type IEventWizardBlock,
  type IEventWizardDraft,
  type IEventWizardQuestionStep,
  type IEventWizardStep,
  type IEventWizardValues,
  type ISportOption,
} from '@/features/event-wizard';
import { getSportPickerLabel, SportPicker, type ISportPickerValue } from '@/features/sport-picker';
import type { IUserRole } from '@/shared/api/auth/model/types';
import { getApiErrorMessage } from '@/shared/api/errors';
import { getPostCreateEventMutationOptions, getPublishedEventPath } from '@/shared/api/events/api/postCreateEvent';
import type { IActivityFormatMeta } from '@/shared/api/myEvents';
import { cn } from '@/shared/lib/cn';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { formatDateTime, getBrowserTimeZone } from '@/shared/lib/event-time';
import { getEventInputTimeZone } from '@/shared/lib/zoned-input';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { useBrowserTimeZone } from '@/shared/ui/EventTime';
import { FormDateTime } from '@/shared/ui/form/ui/FormDateTime';
import { formatDurationRu, FormDuration } from '@/shared/ui/form/ui/FormDuration';
import { FormToggle } from '@/shared/ui/form/ui/FormToggle';
import { FormTextAreaInput } from '@/shared/ui/form/ui/TextAreaInput';
import { FormTextInput } from '@/shared/ui/form/ui/TextInput';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { SummaryBlock } from '@/shared/ui/SummaryBlock';
import { useTransitionRouter } from '@/shared/ui/TransitionLink/lib/useTransitionRouter';
import { Wizard } from '@/shared/ui/Wizard';
import { ChevronDown, ChevronUp } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useMemo, useState } from 'react';
import { FieldErrors, Resolver, useForm, useWatch } from 'react-hook-form';
import { areExtraBlocksExpanded } from '../model/access';
import { mapServerErrorToBlocks, mapServerErrorToStep } from '../model/serverError';
import { LockedField } from './blocks/LockedField';
import { SettingsBlocks } from './blocks/SettingsBlocks';
import { WhereStep } from './WhereStep';

const isQuestionStep = (step: IEventWizardStep): step is IEventWizardQuestionStep => step !== 'review';

const isWizardStep = (stepId: string): stepId is IEventWizardStep => EVENT_WIZARD_STEPS.some((step) => step === stepId);

const toSportOption = (value: Extract<ISportPickerValue, { kind: 'sport' }>): ISportOption => ({
  id: value.sportId,
  name: value.name,
  isAdminDefined: value.isAdminDefined,
  defaultFormat: value.defaultFormat,
  template: value.template,
});

const toFieldErrors = (issues: { path: PropertyKey[]; message: string }[]): FieldErrors<IEventWizardValues> => {
  const errors: FieldErrors<IEventWizardValues> = {};
  for (const issue of issues) {
    const key = issue.path[0];
    if (typeof key !== 'string' || key in errors) {
      continue;
    }
    errors[key as keyof IEventWizardValues] = { type: 'custom', message: issue.message };
  }
  return errors;
};

const createWizardResolver = (formats: IActivityFormatMeta[]): Resolver<IEventWizardValues> => {
  const schema = createEventWizardSchema({ formats });
  return (values) => {
    const result = schema.safeParse(values);
    if (result.success) {
      return { values: result.data, errors: {} };
    }
    return { values: {}, errors: toFieldErrors(result.error.issues) };
  };
};

export interface IEventWizardProps {
  formats: IActivityFormatMeta[];
  role: IUserRole;
}

/**
 * Рендерит мастер создания: четыре вопроса и проверку. Публикует мероприятие сразу.
 * Дополнительные настройки свёрнуты у участника и раскрыты у организации.
 */
export const EventWizard = ({ formats, role }: IEventWizardProps) => {
  const router = useTransitionRouter();
  const browserTimeZone = useBrowserTimeZone();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<IEventWizardStep>('what');
  const [pickerValue, setPickerValue] = useState<ISportPickerValue | null>(null);
  const [draftMeta, setDraftMeta] = useState<Omit<IEventWizardDraft, 'values'>>({
    source: null,
    defaults: null,
    lockedFields: [],
  });
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [extraOpen, setExtraOpen] = useState(areExtraBlocksExpanded(role));
  const extraBlocksId = useId();
  const [expandedBlocks, setExpandedBlocks] = useState<ReadonlySet<IEventWizardBlock>>(new Set());
  /** После попытки опубликовать ошибки блоков видны и в свёрнутых карточках. */
  const [publishAttempted, setPublishAttempted] = useState(false);
  const resolver = useMemo(() => createWizardResolver(formats), [formats]);
  const { control, getValues, reset, setValue, trigger } = useForm<IEventWizardValues>({
    defaultValues: eventWizardInitialValues,
    resolver,
    mode: 'onTouched',
  });
  const values = useWatch({ control, defaultValue: eventWizardInitialValues }) as IEventWizardValues;
  const creation = useMutation(getPostCreateEventMutationOptions());

  const applySelection = (value: ISportPickerValue | null) => {
    const draft: IEventWizardDraft = { values: getValues(), ...draftMeta };
    const next =
      value === null
        ? {
            ...draft,
            values: { ...draft.values, sportId: null, customSportName: '' },
            source: null,
            defaults: null,
            lockedFields: [],
          }
        : value.kind === 'custom'
          ? applySoftDefaults(draft, value.customSportName)
          : applyTemplate(draft, toSportOption(value));
    setPickerValue(value);
    setDraftMeta({ source: next.source, defaults: next.defaults, lockedFields: next.lockedFields });
    reset(next.values);
  };

  const setBlockExpanded = (block: IEventWizardBlock, isExpanded: boolean) =>
    setExpandedBlocks((current) => {
      const next = new Set(current);
      if (isExpanded) next.add(block);
      else next.delete(block);
      return next;
    });

  /** Раскрывает «Дополнительно» и блоки, где нужно что-то поправить. */
  const revealBlocks = (blocks: IEventWizardBlock[]) => {
    if (blocks.length === 0) return;
    setExtraOpen(true);
    setExpandedBlocks((current) => new Set([...current, ...blocks]));
  };

  const goToStep = (stepId: string) => {
    if (isWizardStep(stepId)) {
      setStep(stepId);
    }
  };

  const publish = async () => {
    setSubmitError(null);
    setPublishAttempted(true);
    const invalid = getFirstInvalidStep(getValues(), { formats });
    if (invalid) {
      setStep(invalid);
      if (isQuestionStep(invalid)) {
        await trigger([...EVENT_WIZARD_STEP_FIELDS[invalid]]);
      } else {
        revealBlocks(Object.keys(getBlockIssues(getValues(), { formats })) as IEventWizardBlock[]);
      }
      return;
    }

    try {
      const created = await creation.mutateAsync(toCreateEventDto({ values: getValues(), ...draftMeta }));
      void queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetPublicEvents] });
      router.push(getPublishedEventPath(created));
    } catch (error) {
      const target = mapServerErrorToStep(error);
      if (target) {
        setStep(target);
      }
      revealBlocks(mapServerErrorToBlocks(error));
      setSubmitError(getApiErrorMessage(error));
    }
  };

  const locked = (field: string) => isFieldLocked(draftMeta, field);
  const blockIssues = getBlockIssues(values, { formats });
  const visibleIssues = Object.fromEntries(
    Object.entries(blockIssues).filter(([block]) => publishAttempted || expandedBlocks.has(block as IEventWizardBlock)),
  );
  const templateName =
    draftMeta.source?.kind === 'sport' && draftMeta.source.isAdminDefined ? draftMeta.source.sportName : undefined;
  const sportLabel = pickerValue ? getSportPickerLabel(pickerValue) : 'Не выбран';
  const whenLabel =
    formatDateTime(values.startsAt, { mode: 'event', locationType: values.locationType, timeZone: browserTimeZone }) ||
    'Не указано';
  const durationLabel = values.durationMinutes !== null ? formatDurationRu(values.durationMinutes) : 'Не указано';

  return (
    <Wizard
      headingLevel="h1"
      stepId={step}
      onStepChange={goToStep}
      canProceed={step === 'review' || isStepValid(step, values)}
      validateStep={async (stepId) => {
        if (!isWizardStep(stepId) || !isQuestionStep(stepId)) {
          return true;
        }
        return trigger([...EVENT_WIZARD_STEP_FIELDS[stepId]]);
      }}
      onSubmit={publish}
      submitLabel="Опубликовать"
      isSubmitting={creation.isPending}
      blockedHint="Заполните этот шаг, чтобы перейти дальше."
      footer={submitError && <ErrorAlert title="Не удалось опубликовать" message={submitError} />}
      steps={[
        {
          id: 'what',
          title: EVENT_WIZARD_STEP_TITLES.what,
          description: 'Выберите вид спорта. Если нужного нет — укажите свой.',
          content: <SportPicker value={pickerValue} onChange={applySelection} />,
        },
        {
          id: 'when',
          title: EVENT_WIZARD_STEP_TITLES.when,
          description: 'Когда встречаетесь и сколько это продлится.',
          content: (
            <div className="flex flex-col gap-5">
              <FormDateTime<IEventWizardValues>
                timeZone={getEventInputTimeZone(values.locationType, browserTimeZone ?? getBrowserTimeZone())}
                control={control}
                name="startsAt"
                label="Дата и время"
                minNow
              />
              <FormDuration<IEventWizardValues> control={control} name="durationMinutes" label="Сколько продлится" />
              {locked('allowLateJoin') ? (
                <LockedField
                  label="Можно присоединиться после начала"
                  value={values.allowLateJoin ? 'Да, до окончания встречи' : 'Нет, запись закроется в момент начала'}
                />
              ) : (
                <FormToggle<IEventWizardValues>
                  control={control}
                  name="allowLateJoin"
                  label="Можно присоединиться после начала"
                  description={values.allowLateJoin ? 'Запись открыта до окончания встречи.' : undefined}
                />
              )}
            </div>
          ),
        },
        {
          id: 'where',
          title: EVENT_WIZARD_STEP_TITLES.where,
          description: 'Очно — адрес и точка на карте. Онлайн — площадка, без адреса.',
          content: <WhereStep control={control} setValue={setValue} locationLocked={locked('locationType')} />,
        },
        {
          id: 'description',
          title: EVENT_WIZARD_STEP_TITLES.description,
          description: 'Одной-двумя строками: так встречу увидят в списке.',
          content: (
            <div className="flex flex-col gap-5">
              <FormTextInput<IEventWizardValues>
                control={control}
                name="title"
                label="Название"
                placeholder="Например, вечерний футбол в Лужниках"
              />
              <FormTextAreaInput<IEventWizardValues>
                control={control}
                name="description"
                label="Описание"
                rows={2}
                placeholder="Сыграем два тайма. Мяч принесём."
                description="Пример: «Сыграем два тайма. Мяч принесём.»"
              />
            </div>
          ),
        },
        {
          id: 'review',
          title: EVENT_WIZARD_STEP_TITLES.review,
          description: 'Всё уже заполнено. Можно поправить любой блок.',
          content: (
            <div className="flex flex-col gap-4">
              <SummaryBlock
                title="Что"
                templateName={templateName}
                rows={[{ label: 'Вид спорта', value: sportLabel }]}
                onEdit={() => setStep('what')}
              />
              <SummaryBlock
                title="Когда"
                rows={[
                  { label: 'Начало', value: whenLabel },
                  { label: 'Длительность', value: durationLabel },
                  {
                    label: 'После начала',
                    value: values.allowLateJoin ? 'Можно присоединиться' : 'Запись закроется',
                    locked: locked('allowLateJoin'),
                  },
                ]}
                onEdit={() => setStep('when')}
              />
              <SummaryBlock
                title="Где"
                rows={
                  values.locationType === 'online'
                    ? [
                        { label: 'Тип', value: LOCATION_TYPE_LABELS.online, locked: locked('locationType') },
                        { label: 'Ссылка', value: values.onlineLink.trim() || 'Не указано' },
                      ]
                    : [
                        { label: 'Тип', value: LOCATION_TYPE_LABELS.offline, locked: locked('locationType') },
                        { label: 'Адрес', value: values.location || 'Не указано' },
                      ]
                }
                onEdit={() => setStep('where')}
              />
              <SummaryBlock
                title="Описание"
                rows={[
                  { label: 'Название', value: values.title || 'Не указано' },
                  { label: 'Текст', value: values.description || 'Не указано' },
                ]}
                onEdit={() => setStep('description')}
              />
              <div className="flex flex-col gap-4 pt-2">
                <div className="flex flex-col gap-2">
                  <Button
                    type="button"
                    aria-expanded={extraOpen}
                    aria-controls={extraBlocksId}
                    className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto tablet-sm:self-start')}
                    onPress={() => setExtraOpen((open) => !open)}
                  >
                    {extraOpen ? (
                      <ChevronUp width={18} height={18} aria-hidden="true" />
                    ) : (
                      <ChevronDown width={18} height={18} aria-hidden="true" />
                    )}
                    {extraOpen ? 'Скрыть дополнительные настройки' : 'Дополнительно'}
                  </Button>
                  {!extraOpen && (
                    <p className="text-base text-zinc-600">
                      Состав, уровень, что взять и запись уже заполнены
                      {templateName ? ` из шаблона «${templateName}»` : ''}. Можно поменять.
                    </p>
                  )}
                </div>
                <div id={extraBlocksId} hidden={!extraOpen}>
                  <SettingsBlocks
                    control={control}
                    setValue={setValue}
                    values={values}
                    lockedFields={draftMeta.lockedFields}
                    formats={formats}
                    template={{
                      // defaults хранят роли шаблона в форме (capacity = defaultCount шаблона): возвращаем шаблонный вид
                      roles: (draftMeta.defaults?.roles ?? []).map(({ code, name, capacity }) => ({
                        code,
                        name,
                        defaultCount: capacity,
                      })),
                      equipment: draftMeta.defaults?.equipment ?? [],
                    }}
                    templateName={templateName}
                    expanded={expandedBlocks}
                    onExpandedChange={setBlockExpanded}
                    issues={visibleIssues}
                  />
                </div>
              </div>
            </div>
          ),
        },
      ]}
    />
  );
};
