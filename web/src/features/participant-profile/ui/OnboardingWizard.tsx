'use client';

import { formatSearchRadius, getSearchRadiusOptions } from '@/entities/profile';
import { getApiErrorMessage } from '@/shared/api/errors';
import type { IProfile } from '@/shared/api/profile/model/types';
import type { ISport } from '@/shared/api/sports/model/types';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { useBrowserTimeZone } from '@/shared/ui/EventTime';
import { FormChoiceChips } from '@/shared/ui/form/ui/FormChoiceChips';
import { FormSegmented } from '@/shared/ui/form/ui/FormSegmented';
import { ghostButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Wizard, type IWizardStep } from '@/shared/ui/Wizard';
import { Button } from '@heroui/react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { getCustomTimeRangeError } from '../model/customTimes';
import { buildRadiusUpdate, parseSportIds } from '../model/requests';
import { useProfileFormSchema, type IProfileFormValues } from '../model/schema';
import { getSportChoiceOptions } from '../model/sports';
import { getNextOnboardingStep, type IOnboardingStep } from '../model/steps';
import { useProfileMutations } from '../model/useProfileMutations';
import { useTimePreferences } from '../model/useTimePreferences';
import { getProfileFormValues, getTimePresetOptions } from '../model/values';
import { CustomTimeRanges } from './CustomTimeRanges';
import { OnboardingWizardSkeleton } from './ProfileSkeletons';
import { TimeInputMode } from './TimeInputMode';

export interface IOnboardingWizardProps {
  /** Актуальный профиль: после каждого сохранённого шага он перечитывается. */
  profile: IProfile;
  sports: ISport[];
  /** Знакомство закончено или отложено — дальше на главную. */
  onFinished: () => void;
}

/**
 * Знакомство после регистрации: три вопроса по одному («Чем хотите заниматься?», «Когда вам удобно?»,
 * «Как далеко готовы ехать?»). Ответ сохраняется на «Далее», поэтому ушедший с середины ничего не теряет.
 * Удобное время задаётся точными интервалами по дням недели. Любой вопрос можно пропустить, всё знакомство — отложить.
 */
const OnboardingWizardContent = ({ profile, sports, onFinished }: IOnboardingWizardProps) => {
  const { resolvedSchema } = useProfileFormSchema();
  const { control, getValues, setValue } = useForm<IProfileFormValues>({
    defaultValues: getProfileFormValues(profile),
    resolver: resolvedSchema,
  });
  const sportIds = useWatch({ control, name: 'sportIds' });
  const timePresets = useWatch({ control, name: 'timePresets' });
  const timePreferences = useTimePreferences(
    profile.preferredTimeRanges,
    () => getValues('timePresets'),
    (values) => setValue('timePresets', values),
    'exact',
  );
  const { mode, customTimes: timeRanges, setCustomTimes: setTimeRanges } = timePreferences;
  const [stepId, setStepId] = useState<IOnboardingStep>(() => getNextOnboardingStep(profile.missingSteps) ?? 'sports');
  const [error, setError] = useState<string | null>(null);
  const [isPostponing, setIsPostponing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const { saveSports, updateProfile } = useProfileMutations();

  const sportOptions = getSportChoiceOptions(sports);
  const savedSportIds = profile.interests.map((interest) => interest.sport.id);

  const run = async (action: () => Promise<unknown>): Promise<boolean> => {
    setError(null);
    setIsSaving(true);
    try {
      await action();
      return true;
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Не удалось сохранить ответ. Попробуйте ещё раз.'));
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const saveStep = (step: string) => {
    if (step === 'sports') {
      return run(() => saveSports(savedSportIds, parseSportIds(getValues('sportIds'))));
    }
    if (step === 'times') {
      return run(() => updateProfile({ preferredTimeRanges: timePreferences.getRanges() }));
    }

    return true;
  };

  const finish = async () => {
    if (await run(() => updateProfile(buildRadiusUpdate(getValues('radiusKm'), true)))) {
      onFinished();
    }
  };

  const postpone = async () => {
    setIsPostponing(true);
    try {
      if (await run(() => updateProfile({ onboardingCompleted: true }))) {
        onFinished();
      }
    } finally {
      setIsPostponing(false);
    }
  };

  const steps: IWizardStep[] = [
    {
      id: 'sports',
      isOptional: true,
      title: 'Чем хотите заниматься?',
      description: 'Отметьте один или несколько видов спорта — будем предлагать встречи по ним.',
      content:
        sportOptions.length > 0 ? (
          <FormChoiceChips<IProfileFormValues>
            mode="multiple"
            name="sportIds"
            control={control}
            label="Виды спорта"
            options={sportOptions}
          />
        ) : (
          <p className="text-body-large text-zinc-700">
            Справочник видов спорта пока пуст. Пропустите этот вопрос — выбрать можно будет позже в «Моём профиле».
          </p>
        ),
    },
    {
      id: 'times',
      isOptional: true,
      title: 'Когда вам удобно?',
      description: 'Выберите дни и укажите удобное время с точностью до минуты.',
      content: (
        <div className="flex flex-col gap-4">
          <TimeInputMode value={mode} onChange={timePreferences.changeMode} disabled={isSaving} />
          {timePreferences.error && <ErrorAlert title="Проверьте время" message={timePreferences.error} />}
          {mode === 'exact' ? (
            <CustomTimeRanges value={timeRanges} onChange={setTimeRanges} disabled={isSaving} />
          ) : (
            <FormChoiceChips<IProfileFormValues>
              mode="multiple"
              name="timePresets"
              control={control}
              label="Удобное время"
              options={getTimePresetOptions()}
            />
          )}
        </div>
      ),
    },
    {
      id: 'radius',
      isOptional: true,
      title: 'Как далеко готовы ехать?',
      description: 'Будем предлагать встречи не дальше этого расстояния. Онлайн-встречи — без ограничений.',
      content: (
        <FormSegmented<IProfileFormValues>
          name="radiusKm"
          control={control}
          label="Расстояние от вас"
          options={getSearchRadiusOptions(profile.searchRadiusKm).map((km) => ({
            value: String(km),
            label: formatSearchRadius(km),
          }))}
        />
      ),
    },
  ];

  const canProceed =
    (stepId === 'sports' && sportIds.length > 0) ||
    (stepId === 'times' &&
      (mode === 'presets'
        ? timePresets.length > 0
        : timeRanges.length > 0 && timeRanges.every((range) => getCustomTimeRangeError(range) === null))) ||
    stepId === 'radius';

  return (
    <div className="flex flex-col gap-4">
      <Wizard
        steps={steps}
        stepId={stepId}
        onStepChange={(next) => {
          setError(null);
          setStepId(next as IOnboardingStep);
        }}
        canProceed={canProceed}
        blockedHint={
          stepId === 'sports'
            ? 'Отметьте хотя бы один вид спорта или нажмите «Пропустить».'
            : 'Укажите корректное время начала и окончания или нажмите «Пропустить».'
        }
        validateStep={saveStep}
        onSubmit={finish}
        submitLabel="Готово"
        headingLevel="h1"
        footer={error && <ErrorAlert title="Ответ не сохранён" message={error} />}
      />
      <div className="flex flex-col items-start gap-1 px-1">
        <Button type="button" className={ghostButtonClassName} isPending={isPostponing} onPress={() => void postpone()}>
          {isPostponing ? 'Сохраняем…' : 'Заполнить позже'}
        </Button>
        <p className="text-base text-zinc-600">Ответить на эти вопросы можно в любой момент в разделе «Мой профиль».</p>
      </div>
    </div>
  );
};

/** Запускает квиз после определения пояса браузера, чтобы местные пресеты и интервалы получили верные начальные значения. */
export const OnboardingWizard = (props: IOnboardingWizardProps) => {
  const timeZone = useBrowserTimeZone();
  return timeZone ? <OnboardingWizardContent key={timeZone} {...props} /> : <OnboardingWizardSkeleton />;
};
