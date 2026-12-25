'use client';

import { formatSearchRadius, getSearchRadiusOptions } from '@/entities/profile';
import { getApiErrorMessage } from '@/shared/api/errors';
import { getMyProfileQueryOptions } from '@/shared/api/profile/api/getMyProfile';
import type { IProfile } from '@/shared/api/profile/model/types';
import { getSportsQueryOptions } from '@/shared/api/sports/api/getSports';
import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { useBrowserTimeZone } from '@/shared/ui/EventTime';
import { FormChoiceChips } from '@/shared/ui/form/ui/FormChoiceChips';
import { FormSegmented } from '@/shared/ui/form/ui/FormSegmented';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button, Modal } from '@heroui/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { getCustomTimeRangeError } from '../model/customTimes';
import { LEVEL_OPTIONS } from '../model/levels';
import type { IProfileQuestion } from '../model/nextQuestion';
import { useProfileQuestionModalStore } from '../model/questionModalStore';
import { getSportChoiceOptions } from '../model/sports';
import { useAnswerProfileQuestion, type IProfileQuestionAnswer } from '../model/useAnswerProfileQuestion';
import { useTimePreferences } from '../model/useTimePreferences';
import { getProfileFormValues, getTimePresetOptions } from '../model/values';
import { CustomTimeRanges } from './CustomTimeRanges';
import { ProfileQuestionSkeleton } from './ProfileSkeletons';
import { TimeInputMode } from './TimeInputMode';

interface IQuestionText {
  title: string;
  description: string;
}

const getQuestionText = (question: IProfileQuestion): IQuestionText => {
  switch (question.step) {
    case 'sports':
      return {
        title: 'Чем хотите заниматься?',
        description: 'Отметьте один или несколько видов спорта — будем предлагать встречи по ним.',
      };
    case 'times':
      return { title: 'Когда вам удобно?', description: 'Выберите одно или несколько.' };
    case 'radius':
      return {
        title: 'Как далеко готовы ехать?',
        description: 'Будем предлагать встречи не дальше этого расстояния. Онлайн-встречи — без ограничений.',
      };
    case 'level':
      return {
        title: `Ваш уровень в виде «${question.sportName}»?`,
        description: 'Чтобы предлагать встречи по силам: новичкам — там, где им рады, опытным — где интересно.',
      };
  }
};

const isAnswerChosen = (question: IProfileQuestion, answer: IProfileQuestionAnswer) => {
  switch (question.step) {
    case 'sports':
      return answer.sportIds.length > 0;
    case 'times':
      return answer.timePresets.length > 0;
    case 'radius':
      return answer.radiusKm !== '';
    case 'level':
      return answer.level !== null;
  }
};

interface IQuestionFormProps {
  question: IProfileQuestion;
  profile: IProfile;
  onAnswered: () => void;
  onCancel: () => void;
}

const QuestionForm = ({ question, profile, onAnswered, onCancel }: IQuestionFormProps) => {
  const { control, handleSubmit, formState, getValues, setValue } = useForm<IProfileQuestionAnswer>({
    defaultValues: { ...getProfileFormValues(profile), level: null },
  });
  const answer = useWatch({ control }) as IProfileQuestionAnswer;
  const timePreferences = useTimePreferences(
    profile.preferredTimeRanges,
    () => getValues('timePresets'),
    (values) => setValue('timePresets', values),
  );
  const sportsQuery = useQuery(getSportsQueryOptions(undefined, { enabled: question.step === 'sports' }));
  const answerQuestion = useAnswerProfileQuestion();
  const [error, setError] = useState<string | null>(null);
  const [isBlocked, setIsBlocked] = useState(false);
  const isExactTime = question.step === 'times' && timePreferences.mode === 'exact';
  const isChosen = isExactTime
    ? timePreferences.customTimes.length > 0 &&
      timePreferences.customTimes.every((range) => getCustomTimeRangeError(range) === null)
    : isAnswerChosen(question, answer);

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    if (!isChosen) {
      setIsBlocked(true);
      return;
    }
    try {
      await answerQuestion(
        question,
        profile,
        question.step === 'times'
          ? { ...values, preferredTimeRanges: timePreferences.getRanges(values.timePresets) }
          : values,
      );
      onAnswered();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Не удалось сохранить ответ. Попробуйте ещё раз.'));
    }
  });

  let field: ReactNode;
  switch (question.step) {
    case 'sports': {
      const options = getSportChoiceOptions(sportsQuery.data ?? []);
      field = sportsQuery.isPending ? (
        <ProfileQuestionSkeleton label="Загружаем виды спорта" />
      ) : sportsQuery.isError ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorAlert title="Не удалось загрузить виды спорта" message={getApiErrorMessage(sportsQuery.error)} />
          <Button type="button" className={secondaryButtonClassName} onPress={() => void sportsQuery.refetch()}>
            Повторить
          </Button>
        </div>
      ) : options.length > 0 ? (
        <FormChoiceChips<IProfileQuestionAnswer>
          mode="multiple"
          name="sportIds"
          control={control}
          label="Виды спорта"
          options={options}
        />
      ) : (
        <p className="text-body-large text-zinc-700">Справочник видов спорта пока пуст — загляните позже.</p>
      );
      break;
    }
    case 'times':
      field = (
        <div className="flex flex-col gap-4">
          <TimeInputMode
            value={timePreferences.mode}
            onChange={timePreferences.changeMode}
            disabled={formState.isSubmitting}
          />
          {timePreferences.error && <ErrorAlert title="Проверьте время" message={timePreferences.error} />}
          {timePreferences.mode === 'exact' ? (
            <CustomTimeRanges
              value={timePreferences.customTimes}
              onChange={timePreferences.setCustomTimes}
              disabled={formState.isSubmitting}
            />
          ) : (
            <FormChoiceChips<IProfileQuestionAnswer>
              mode="multiple"
              name="timePresets"
              control={control}
              label="Удобное время"
              options={getTimePresetOptions()}
            />
          )}
        </div>
      );
      break;
    case 'radius':
      field = (
        <FormSegmented<IProfileQuestionAnswer>
          name="radiusKm"
          control={control}
          label="Расстояние от вас"
          options={getSearchRadiusOptions(profile.searchRadiusKm).map((km) => ({
            value: String(km),
            label: formatSearchRadius(km),
          }))}
        />
      );
      break;
    case 'level':
      field = (
        <FormSegmented<IProfileQuestionAnswer>
          name="level"
          control={control}
          label={`Ваш уровень в виде «${question.sportName}»`}
          options={LEVEL_OPTIONS}
        />
      );
      break;
  }

  return (
    <form noValidate className="flex flex-col gap-5" onSubmit={(event) => void onSubmit(event)}>
      {field}

      {isBlocked && !isChosen && (
        <p role="status" className="text-base text-zinc-700">
          Выберите хотя бы один вариант или нажмите «Не сейчас».
        </p>
      )}
      {error && <ErrorAlert title="Ответ не сохранён" message={error} />}

      <div className="flex flex-col gap-3 tablet-sm:flex-row">
        <Button
          type="submit"
          className={cn(primaryButtonClassName, 'w-full tablet-sm:w-auto')}
          isPending={formState.isSubmitting}
        >
          {formState.isSubmitting ? 'Сохраняем…' : 'Сохранить'}
        </Button>
        <Button
          type="button"
          className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto')}
          aria-disabled={formState.isSubmitting || undefined}
          onPress={() => {
            if (!formState.isSubmitting) {
              onCancel();
            }
          }}
        >
          Не сейчас
        </Button>
      </div>
    </form>
  );
};

const getQuestionKey = (question: IProfileQuestion) =>
  question.step === 'level' ? `level-${question.sportId}` : question.step;

/**
 * Один вопрос профиля в модалке — тот же контрол, что в знакомстве. Открывается из блока «Точность подбора»
 * через `useProfileQuestionModalStore`; после ответа профиль и подборка перечитываются и модалка сама
 * открывает следующий незаполненный вопрос, пока профиль не заполнен.
 */
export const ProfileQuestionModal = () => {
  const timeZone = useBrowserTimeZone();
  const question = useProfileQuestionModalStore((store) => store.question);
  const close = useProfileQuestionModalStore((store) => store.close);
  const openNextQuestion = useProfileQuestionModalStore((store) => store.openNextQuestion);
  const queryClient = useQueryClient();
  const profileQuery = useQuery(getMyProfileQueryOptions({ enabled: question !== undefined }));

  // Мутация ответа уже перечитала активный запрос профиля — берём свежие данные из кеша.
  const handleAnswered = async () => {
    const profile = await queryClient.ensureQueryData(getMyProfileQueryOptions());
    openNextQuestion(profile);
  };

  // Пока модалка закрывается, показываем последний вопрос, а не пустое окно.
  const [shownQuestion, setShownQuestion] = useState(question);
  if (question !== undefined && question !== shownQuestion) {
    setShownQuestion(question);
  }

  const text = shownQuestion && getQuestionText(shownQuestion);

  return (
    <Modal.Root isOpen={question !== undefined} onOpenChange={(open) => !open && close()}>
      <Modal.Backdrop className="bg-foreground/30">
        <Modal.Container placement="center">
          <Modal.Dialog className="w-full max-w-140 rounded-xl bg-background p-6 tablet-sm:p-8">
            <Modal.CloseTrigger aria-label="Закрыть" />
            {shownQuestion && text && (
              <>
                <Modal.Header className="flex flex-col gap-2">
                  <Modal.Heading className="text-subtitle font-semibold text-foreground tablet-sm:text-title">
                    {text.title}
                  </Modal.Heading>
                  <p className="text-body-large text-zinc-700">{text.description}</p>
                </Modal.Header>
                <Modal.Body className="mt-5">
                  {profileQuery.data && timeZone ? (
                    <QuestionForm
                      key={`${getQuestionKey(shownQuestion)}:${timeZone}`}
                      question={shownQuestion}
                      profile={profileQuery.data}
                      onAnswered={() => void handleAnswered()}
                      onCancel={close}
                    />
                  ) : profileQuery.isError ? (
                    <div className="flex flex-col items-start gap-3">
                      <ErrorAlert
                        title="Не удалось загрузить профиль"
                        message={getApiErrorMessage(profileQuery.error)}
                      />
                      <Button
                        type="button"
                        className={secondaryButtonClassName}
                        onPress={() => void profileQuery.refetch()}
                      >
                        Повторить
                      </Button>
                    </div>
                  ) : (
                    <ProfileQuestionSkeleton label="Загружаем профиль" withActions />
                  )}
                </Modal.Body>
              </>
            )}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal.Root>
  );
};
