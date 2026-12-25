'use client';

import { CreateEventLink } from '@/features/account-menu/ui/CreateEventLink';
import { useAuthModalStore } from '@/features/auth-modal';
import { useProfileMutations } from '@/features/participant-profile/model/useProfileMutations';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import type { IMe } from '@/shared/api/auth/model/types';
import { getApiErrorMessage } from '@/shared/api/errors';
import { getMyProfileQueryOptions } from '@/shared/api/profile/api/getMyProfile';
import type { IProfile } from '@/shared/api/profile/model/types';
import { getSportsQueryOptions } from '@/shared/api/sports/api/getSports';
import { cn } from '@/shared/lib/cn';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { FIRST_VISIT_RETURN_PATH } from '@/shared/lib/returnTo';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { QuizNav } from '@/shared/ui/QuizNav';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Button } from '@heroui/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from 'react';
import {
  createFirstVisitDraft,
  getDraftTimeRanges,
  isQuizAnswerValid,
  QUIZ_STEPS,
  type IFirstVisitDraft,
  type IQuizStep,
} from '../model/draft';
import {
  createProfileQuizDraft,
  getDraftMatchingAnswers,
  getProfileMatchingAnswers,
  getProfileQuizSteps,
  getQuizGreeting,
  resolveQuizPanelView,
  type IQuizMatchingAnswers,
} from '../model/panelState';
import type { IQuizSport } from '../model/sportStep';
import { useFirstVisitDraft } from '../model/useFirstVisitDraft';
import { PersonalPreview } from './PersonalPreview';
import styles from './Quiz.module.css';
import { QuizFlowModal } from './QuizFlowModal';
import { QuizFlowProgress } from './QuizFlowProgress';
import { QuizIllustration } from './QuizIllustration';
import { QuizMatching } from './QuizMatching';
import { QUESTION_TITLES, QuizQuestion } from './QuizQuestion';

export interface IFirstVisitQuizProps {
  className?: string;
}

interface IQuizBodyProps {
  sports: IQuizSport[];
}

interface IQuizCatalogProps extends IQuizBodyProps {
  sportsReady: boolean;
  sportsError: Error | null;
  onRetrySports: () => void;
}

interface IParticipantQuizProps extends IQuizCatalogProps {
  userId: number;
}

/** Четыре вопроса квиза и два шага подбора (возраст и условия) — так же считает прогресс `QuizMatching`. */
const TOTAL_QUIZ_STEPS = QUIZ_STEPS.length + 2;

const ANSWER_HINTS: Record<IQuizStep, string> = {
  sports: 'Выберите хотя бы один вид спорта.',
  times: 'Выберите удобное время или укажите его точно.',
  radius: 'Выберите расстояние.',
  level: 'Выберите уровень для каждого вида спорта.',
};

const GUEST_LEAD = 'Короткий опрос — и найдём подходящие встречи';

const PROFILE_LEAD = 'Уточним ваши предпочтения и подберём подходящие встречи';
const RESUME_LEAD = 'Сохраним ваши ответы и подберём подходящие встречи';

/**
 * Скелетон ожидания данных внутри панели: `panel` повторяет приглашение (текст и кнопка),
 * `flow` — экран вопроса в модалке (заголовок, варианты, кнопка). Скринридер читает только sr-only текст статуса,
 * сами скелетоны скрыты от него.
 */
const QuizStatus = ({ children, variant = 'panel' }: { children: ReactNode; variant?: 'panel' | 'flow' }) => (
  <div role="status" className="w-full">
    <div aria-hidden="true" className="flex w-full flex-col gap-6">
      {variant === 'flow' ? (
        <>
          <Skeleton className="h-7 w-3/4 flex-none rounded-(--sl-radius-control)" />
          <Skeleton
            count={3}
            containerClassName="gap-3"
            className="h-14 w-full flex-none rounded-(--sl-radius-control)"
          />
        </>
      ) : (
        <Skeleton
          count={2}
          containerClassName="gap-2"
          className="h-5 w-full max-w-[36ch] flex-none rounded-(--sl-radius-control) last:w-2/3"
        />
      )}
      <Skeleton className="h-13 w-full flex-none rounded-(--sl-radius-control) sm:w-44" />
    </div>
    <span className="sr-only">{children}</span>
  </div>
);

/** Ошибка запроса с повтором: каталог не подменяется заготовками. */
const QuizRetry = ({
  title,
  error,
  isPending,
  onRetry,
  children,
}: {
  title: string;
  error: unknown;
  isPending?: boolean;
  onRetry: () => void;
  children?: ReactNode;
}) => (
  <div className={styles.inlineStatus}>
    <ErrorAlert title={title} message={getApiErrorMessage(error)} />
    <Button type="button" className={secondaryButtonClassName} isPending={isPending} onPress={onRetry}>
      Повторить
    </Button>
    {children}
  </div>
);

/** Заголовок вопроса: при появлении получает фокус и остаётся видимым под закреплённой шапкой. */
const QuizHeading = ({ id, children }: { id: string; children: ReactNode }) => {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      ref.current?.focus({ preventScroll: true });
      ref.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <h3 ref={ref} id={id} tabIndex={-1} className={styles.question}>
      {children}
    </h3>
  );
};

/** Приглашает подобрать занятия; открывает квиз по кнопке без показа прогресса до старта. */
const QuizInvitation = ({ lead, onStart }: { lead: string; onStart: () => void }) => (
  <div className={styles.invitation} data-quiz-stage="invitation" data-quiz-art="sneakers">
    <h3 className={styles.invitationTitle}>Подберём занятия по душе</h3>
    <p className={styles.lead}>{lead}</p>
    <Button type="button" className={cn(primaryButtonClassName, styles.mainAction)} onPress={onStart}>
      Подобрать занятия
    </Button>
  </div>
);

interface IQuizStepScreenProps {
  step: IQuizStep;
  draft: IFirstVisitDraft;
  sports: IQuizSport[];
  isFirst: boolean;
  isLast: boolean;
  isPending?: boolean;
  lastLabel: string;
  notice?: ReactNode;
  error?: ReactNode;
  restartLabel?: string;
  isRestartDisabled?: boolean;
  onChange: (draft: IFirstVisitDraft) => void;
  onBack: () => void;
  onNext: () => void;
  onRestart: () => void;
}

/** Экран вопроса: прогресс сверху, заголовок с фокусом, варианты, «Назад»/«Дальше» и «Начать заново». */
const QuizStepScreen = ({
  step,
  draft,
  sports,
  isFirst,
  isLast,
  isPending = false,
  lastLabel,
  notice,
  error,
  restartLabel = 'Начать заново',
  isRestartDisabled = false,
  onChange,
  onBack,
  onNext,
  onRestart,
}: IQuizStepScreenProps) => {
  const titleId = useId();
  return (
    <div className={styles.stage} data-quiz-stage="steps">
      <QuizFlowProgress current={QUIZ_STEPS.indexOf(step) + 1} total={TOTAL_QUIZ_STEPS} />
      {notice}
      <QuizHeading key={step} id={titleId}>
        {QUESTION_TITLES[step]}
      </QuizHeading>
      <QuizQuestion
        step={step}
        draft={draft}
        sports={sports}
        titleId={titleId}
        disabled={isPending}
        onChange={onChange}
      />
      {error}
      <QuizNav
        onBack={isFirst ? undefined : onBack}
        onNext={onNext}
        nextLabel={isLast ? lastLabel : 'Дальше'}
        isNextDisabled={!isQuizAnswerValid(draft, step)}
        isPending={isPending}
        hint={ANSWER_HINTS[step]}
      />
      <div className={styles.footer}>
        <Button
          type="button"
          variant="ghost"
          className={styles.textButton}
          isDisabled={isRestartDisabled}
          onPress={onRestart}
        >
          {restartLabel}
        </Button>
      </div>
    </div>
  );
};

/** Подбор после вопросов: `QuizMatching` со своими шагами и «Начать заново» под ним. */
const QuizResults = ({
  answers,
  onBack,
  onRestart,
  restartLabel = 'Начать заново',
  isRestartDisabled = false,
  children,
}: {
  answers: IQuizMatchingAnswers;
  onBack: () => void;
  onRestart: () => void;
  restartLabel?: string;
  isRestartDisabled?: boolean;
  children: ReactNode;
}) => (
  <div className={styles.results} data-quiz-stage="results">
    <QuizMatching
      sportIds={answers.sportIds}
      levels={answers.levels}
      preferredTimeRanges={answers.preferredTimeRanges}
      radiusKm={answers.radiusKm}
      onBack={onBack}
    >
      {children}
    </QuizMatching>
    <Button
      type="button"
      variant="ghost"
      className={styles.textButton}
      isDisabled={isRestartDisabled}
      onPress={onRestart}
    >
      {restartLabel}
    </Button>
  </div>
);

/** Даёт гостю ответить без входа и запрашивает сохранение только после явного подтверждения. */
const GuestQuiz = ({ sports, sportsReady, sportsError, onRetrySports }: IQuizCatalogProps) => {
  const [started, setStarted] = useState(false);
  const { draft, ready, storageError, saveDraft } = useFirstVisitDraft();
  const openAuth = useAuthModalStore((store) => store.openWithReturn);

  const step = QUIZ_STEPS[draft.step];
  const update = (next: IFirstVisitDraft) => saveDraft({ ...next, saveRequested: false });
  const restart = () => saveDraft(createFirstVisitDraft());
  const requestSave = () => {
    if (!QUIZ_STEPS.every((item) => isQuizAnswerValid(draft, item))) return;
    if (saveDraft({ ...draft, saveRequested: true })) openAuth(FIRST_VISIT_RETURN_PATH);
  };
  const storageAlert = storageError && <ErrorAlert message={storageError} />;

  /** Вопросы и подбор открываются на весь экран; приглашение остаётся под модалкой. */
  const flow = started ? (
    <QuizFlowModal onClose={() => setStarted(false)}>
      {!ready ? (
        <QuizStatus variant="flow">Готовим вопросы…</QuizStatus>
      ) : !sportsReady ? (
        sportsError ? (
          <QuizRetry title="Не удалось загрузить виды спорта" error={sportsError} onRetry={onRetrySports}>
            {storageAlert}
          </QuizRetry>
        ) : (
          <QuizStatus variant="flow">Загружаем виды спорта…</QuizStatus>
        )
      ) : step ? (
        <QuizStepScreen
          key={draft.id}
          step={step}
          draft={draft}
          sports={sports}
          isFirst={draft.step === 0}
          isLast={draft.step === QUIZ_STEPS.length - 1}
          lastLabel="Показать встречи"
          error={storageAlert}
          onChange={update}
          onBack={() => update({ ...draft, step: draft.step - 1 })}
          onNext={() => update({ ...draft, step: Math.min(draft.step + 1, QUIZ_STEPS.length) })}
          onRestart={restart}
        />
      ) : (
        <>
          <QuizResults
            answers={getDraftMatchingAnswers(draft)}
            onBack={() => update({ ...draft, step: QUIZ_STEPS.length - 1 })}
            onRestart={restart}
          >
            <Button type="button" className={cn(primaryButtonClassName, styles.mainAction)} onPress={requestSave}>
              Сохранить предпочтения
            </Button>
          </QuizResults>
          {storageAlert}
        </>
      )}
    </QuizFlowModal>
  ) : null;

  return (
    <>
      <QuizInvitation lead={GUEST_LEAD} onStart={() => setStarted(true)} />
      {flow}
    </>
  );
};

/** Повторное прохождение с чистого листа для проверки: ответы живут только в памяти и не меняют профиль. */
const QuizPreview = ({ sports, onFinish }: IQuizBodyProps & { onFinish: () => void }) => {
  const [answers, setAnswers] = useState(createFirstVisitDraft);
  const [round, setRound] = useState(0);
  const step = QUIZ_STEPS[answers.step];
  const restart = () => {
    setAnswers(createFirstVisitDraft());
    setRound((value) => value + 1);
  };
  const notice = <p className={styles.notice}>Повторное прохождение не меняет ваш профиль.</p>;

  if (!step)
    return (
      <QuizResults
        key={round}
        answers={getDraftMatchingAnswers(answers)}
        onBack={() => setAnswers({ ...answers, step: QUIZ_STEPS.length - 1 })}
        onRestart={onFinish}
        restartLabel="Вернуться к подборке"
      >
        <TransitionLink href={ERoutesEnum.ForYou} className={cn(primaryButtonClassName, styles.mainAction)}>
          Открыть «Для вас»
        </TransitionLink>
      </QuizResults>
    );

  return (
    <QuizStepScreen
      key={round}
      step={step}
      draft={answers}
      sports={sports}
      isFirst={answers.step === 0}
      isLast={answers.step === QUIZ_STEPS.length - 1}
      lastLabel="Показать встречи"
      notice={answers.step === 0 ? notice : undefined}
      onChange={setAnswers}
      onBack={() => setAnswers({ ...answers, step: answers.step - 1 })}
      onNext={() => setAnswers({ ...answers, step: answers.step + 1 })}
      onRestart={restart}
    />
  );
};

/** Переключает заполнение профиля и повторное прохождение без изменения сохранённых предпочтений. */
const ParticipantQuiz = (props: IParticipantQuizProps) => {
  const [preview, setPreview] = useState(false);
  return (
    <>
      <ParticipantQuizBody {...props} onRestart={() => setPreview(true)} />
      {preview && (
        <QuizFlowModal onClose={() => setPreview(false)}>
          {props.sportsReady ? (
            <QuizPreview sports={props.sports} onFinish={() => setPreview(false)} />
          ) : props.sportsError ? (
            <QuizRetry title="Не удалось загрузить виды спорта" error={props.sportsError} onRetry={props.onRetrySports}>
              <Button type="button" variant="ghost" className={styles.textButton} onPress={() => setPreview(false)}>
                Вернуться к подборке
              </Button>
            </QuizRetry>
          ) : (
            <QuizStatus variant="flow">Готовим вопросы…</QuizStatus>
          )}
        </QuizFlowModal>
      )}
    </>
  );
};

/** Каталог и виды из профиля, которых в каталоге нет: их названия нужны вопросу об уровне. */
const withProfileSports = (sports: IQuizSport[], profile: IProfile): IQuizSport[] => [
  ...sports,
  ...profile.interests
    .filter(({ sport }) => !sports.some((item) => item.id === sport.id))
    .map(({ sport }) => ({ id: sport.id, name: sport.name, isPopular: false })),
];

/** Сохраняет только отсутствующие ответы участника, перечитывая профиль перед каждым изменением. */
const ParticipantQuizBody = ({
  userId,
  sports,
  sportsReady,
  sportsError,
  onRetrySports,
  onRestart,
}: IParticipantQuizProps & { onRestart: () => void }) => {
  /** Вопросы этого прохождения — только о недостающем; `null`, пока участник не нажал «Начать». */
  const [steps, setSteps] = useState<IQuizStep[] | null>(null);
  const [sessionDraft, setSessionDraft] = useState(() => createFirstVisitDraft(userId));
  const profileQuery = useQuery(getMyProfileQueryOptions());
  const queryClient = useQueryClient();
  const { saveSports, saveInterest, updateProfile } = useProfileMutations();
  const { draft, ready, storageError, saveDraft, clearDraft } = useFirstVisitDraft(userId);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resumeFinished, setResumeFinished] = useState(false);
  const [resumeOpen, setResumeOpen] = useState(false);
  const attemptedDraft = useRef<string | null>(null);

  const freshProfile = () => queryClient.fetchQuery({ ...getMyProfileQueryOptions(), staleTime: 0 });
  const saveAnswer = async (step: IQuizStep, answers: IFirstVisitDraft, sessionOnly = false): Promise<IProfile> => {
    const current = await freshProfile();
    if (!current.missingSteps.includes(step)) return current;
    const levelInterests = current.interests.filter(
      (interest) => interest.level === null && (!sessionOnly || answers.sportIds.includes(interest.sport.id)),
    );
    if (step === 'level' && sessionOnly && levelInterests.length === 0) return current;
    const effectiveAnswers =
      step === 'level'
        ? {
            ...answers,
            sportIds: levelInterests.map((interest) => interest.sport.id),
          }
        : answers;
    if (!isQuizAnswerValid(effectiveAnswers, step)) throw new Error('Заполните ответ, чтобы продолжить.');
    if (step === 'sports') {
      const availableIds = answers.sportIds.filter((id) => sports.some((sport) => sport.id === id));
      if (availableIds.length === 0)
        throw new Error('Выбранные интересы больше недоступны. Выберите другие виды спорта.');
      const savedIds = current.interests.map((interest) => interest.sport.id);
      await saveSports(savedIds, [...new Set([...savedIds, ...availableIds])]);
    } else if (step === 'times') {
      await updateProfile({ preferredTimeRanges: getDraftTimeRanges(answers) });
    } else if (step === 'radius') {
      await updateProfile({ searchRadiusKm: answers.radiusKm! });
    } else {
      for (const interest of levelInterests) {
        await saveInterest(interest.sport.id, { level: answers.levels[interest.sport.id] });
      }
    }
    const saved = await freshProfile();
    const stillMissing =
      step === 'level' && sessionOnly
        ? saved.interests.some(
            (interest) =>
              levelInterests.some((target) => target.sport.id === interest.sport.id) && interest.level === null,
          )
        : saved.missingSteps.includes(step);
    if (stillMissing) throw new Error('Ответ пока не появился в профиле. Повторите сохранение.');
    return saved;
  };

  const completeIfReady = async (profile: IProfile) => {
    if (QUIZ_STEPS.every((step) => !profile.missingSteps.includes(step)) && !profile.onboardingCompleted) {
      await updateProfile({ onboardingCompleted: true });
    }
  };

  const resume = async (answers: IFirstVisitDraft) => {
    if (!saveDraft(answers)) {
      setError('Не удалось закрепить ответы за аккаунтом. Разрешите хранилище в браузере и повторите сохранение.');
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      let profile = await freshProfile();
      for (const step of QUIZ_STEPS) {
        if (
          step === 'level' &&
          profile.interests.some((interest) => interest.level === null && !answers.levels[interest.sport.id])
        )
          continue;
        profile = await saveAnswer(step, answers);
      }
      await completeIfReady(profile);
      clearDraft();
      setResumeFinished(true);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Не удалось сохранить ответы. Попробуйте ещё раз.'));
    } finally {
      setIsSaving(false);
    }
  };

  const resumeRequestedDraft = useEffectEvent((answers: IFirstVisitDraft) => {
    void resume(answers);
  });

  useEffect(() => {
    if (
      !ready ||
      !draft.saveRequested ||
      !profileQuery.data ||
      attemptedDraft.current === draft.id ||
      (!sportsReady && profileQuery.data.missingSteps.includes('sports'))
    )
      return;
    attemptedDraft.current = draft.id;
    resumeRequestedDraft(draft);
  }, [ready, draft, profileQuery.data, sportsReady]);

  const next = async (step: IQuizStep) => {
    if (!isQuizAnswerValid(sessionDraft, step)) return;
    setIsSaving(true);
    setError(null);
    try {
      const profile = await saveAnswer(step, sessionDraft, true);
      await completeIfReady(profile);
      const nextDraft = { ...sessionDraft, step: sessionDraft.step + 1, saveRequested: false };
      setSessionDraft(nextDraft);
      saveDraft(nextDraft);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Не удалось сохранить ответ. Попробуйте ещё раз.'));
    } finally {
      setIsSaving(false);
    }
  };

  if (profileQuery.isPending) return <QuizStatus>Загружаем ваши предпочтения…</QuizStatus>;
  if (profileQuery.isError)
    return (
      <QuizRetry
        title="Не удалось загрузить профиль"
        error={profileQuery.error}
        isPending={profileQuery.isFetching}
        onRetry={() => void profileQuery.refetch()}
      />
    );
  const profile = profileQuery.data;
  if (!steps && resolveQuizPanelView({ role: 'user' }, profile) === 'for-you') return <PersonalPreview />;

  const pendingResume = draft.saveRequested && !resumeFinished;

  if (pendingResume) {
    const savedCount = QUIZ_STEPS.filter((item) => !profile.missingSteps.includes(item)).length;
    return (
      <>
        <QuizInvitation lead={RESUME_LEAD} onStart={() => setResumeOpen(true)} />
        {resumeOpen && (
          <QuizFlowModal onClose={() => setResumeOpen(false)}>
            {!sportsReady && profile.missingSteps.includes('sports') ? (
              sportsError ? (
                <QuizRetry title="Не удалось загрузить виды спорта" error={sportsError} onRetry={onRetrySports} />
              ) : (
                <QuizStatus variant="flow">Загружаем интересы для сохранения ответов…</QuizStatus>
              )
            ) : (
              <div className={styles.stage} data-quiz-stage="steps">
                <h3 className={styles.title}>Сохраняем ваши ответы</h3>
                <p role="status" className={styles.lead}>
                  Заполняем только то, чего ещё нет в профиле. Готово: {savedCount} из {QUIZ_STEPS.length}.
                </p>
                {error && <ErrorAlert title="Ответы ещё не сохранены полностью" message={error} />}
                {storageError && <ErrorAlert message={storageError} />}
                {error && (
                  <Button
                    type="button"
                    className={cn(primaryButtonClassName, styles.mainAction)}
                    isPending={isSaving}
                    onPress={() => void resume(draft)}
                  >
                    Повторить сохранение
                  </Button>
                )}
              </div>
            )}
          </QuizFlowModal>
        )}
      </>
    );
  }

  const startQuiz = () => {
    const missingSteps = getProfileQuizSteps(profile);
    setError(null);
    setSessionDraft(createProfileQuizDraft(userId, profile, missingSteps));
    setSteps(missingSteps);
  };

  if (!steps) return <QuizInvitation lead={PROFILE_LEAD} onStart={startQuiz} />;

  const step = steps[sessionDraft.step];
  /** «Начать заново» запускает повторное прохождение в своей модалке — эту закрываем. */
  const closeFlow = () => {
    setError(null);
    setSteps(null);
  };
  const restartFlow = () => {
    closeFlow();
    onRestart();
  };

  /** Вопросы и подбор открываются на весь экран; приглашение остаётся под модалкой. */
  return (
    <>
      <QuizInvitation lead={PROFILE_LEAD} onStart={startQuiz} />
      <QuizFlowModal onClose={closeFlow}>
        {!ready ? (
          <QuizStatus variant="flow">Готовим вопросы…</QuizStatus>
        ) : !sportsReady ? (
          sportsError ? (
            <QuizRetry title="Не удалось загрузить виды спорта" error={sportsError} onRetry={onRetrySports} />
          ) : (
            <QuizStatus variant="flow">Загружаем интересы…</QuizStatus>
          )
        ) : !step && isSaving ? (
          <p role="status" className={styles.hint}>
            Завершаем сохранение предпочтений…
          </p>
        ) : !step ? (
          <QuizResults
            answers={getProfileMatchingAnswers(profile, sessionDraft, steps)}
            onBack={() => setSessionDraft({ ...sessionDraft, step: steps.length - 1 })}
            onRestart={restartFlow}
            isRestartDisabled={!sportsReady}
          >
            <TransitionLink href={ERoutesEnum.ForYou} className={cn(primaryButtonClassName, styles.mainAction)}>
              Открыть «Для вас»
            </TransitionLink>
            <TransitionLink
              href={ERoutesEnum.MyParticipations}
              className={cn(secondaryButtonClassName, styles.mainAction)}
            >
              Мои встречи
            </TransitionLink>
          </QuizResults>
        ) : (
          <QuizStepScreen
            step={step}
            draft={sessionDraft}
            sports={withProfileSports(sports, profile)}
            isFirst={sessionDraft.step === 0}
            isLast={sessionDraft.step === steps.length - 1}
            isPending={isSaving}
            lastLabel="Сохранить и показать встречи"
            error={error && <ErrorAlert title="Ответ не сохранён" message={error} />}
            isRestartDisabled={isSaving || !sportsReady}
            onChange={(nextDraft) => {
              setSessionDraft(nextDraft);
              saveDraft({ ...nextDraft, saveRequested: false });
            }}
            onBack={() => {
              setError(null);
              setSessionDraft({ ...sessionDraft, step: sessionDraft.step - 1 });
            }}
            onNext={() => void next(step)}
            onRestart={restartFlow}
          />
        )}
      </QuizFlowModal>
    </>
  );
};

/** Ссылки организации или администратора вместо квиза. */
const AccountShortcuts = ({ me }: { me: IMe }) => (
  <div className={styles.invitation} data-quiz-stage="invitation">
    <p className={styles.lead}>
      {me.role === 'organization'
        ? me.organization?.status === 'approved'
          ? 'Создавайте встречи и управляйте заявками участников.'
          : me.organization?.status === 'rejected'
            ? 'Заявка требует исправлений. Причина и повторная отправка — в кабинете.'
            : 'Заявка на проверке. Решение появится в кабинете.'
        : 'Для модерации перейдите в панель администратора. Здесь можно посмотреть публичные встречи.'}
    </p>
    <div className={styles.shortcuts}>
      <TransitionLink
        href={me.role === 'organization' ? ERoutesEnum.MyOrganization : ERoutesEnum.Events}
        className={primaryButtonClassName}
      >
        {me.role === 'organization' ? 'Открыть кабинет организации' : 'Перейти к встречам'}
      </TransitionLink>
      {me.role === 'organization' && me.organization?.status === 'approved' && (
        <>
          <CreateEventLink />
          <TransitionLink href={ERoutesEnum.MyEvents} className={secondaryButtonClassName}>
            Мои мероприятия и заявки
          </TransitionLink>
        </>
      )}
    </div>
  </div>
);

/**
 * Панель квиза на главной в трёх состояниях: гость — приглашение и квиз; участник с неполным профилем —
 * вопросы только о недостающем; с заполненным — превью «Для вас». Организации и администратору квиз не нужен.
 */
export const FirstVisitQuiz = ({ className }: IFirstVisitQuizProps) => {
  const greetingId = useId();
  const meQuery = useQuery(getMeQueryOptions());
  const me = meQuery.data;
  const view = me === undefined ? null : resolveQuizPanelView(me);
  const personalQuiz = view === 'guest' || view === 'profile-loading';
  const sportsQuery = useQuery(getSportsQueryOptions(undefined, { enabled: personalQuiz }));
  const retrySports = () => void sportsQuery.refetch();

  return (
    <section className={cn(styles.panel, className)} aria-labelledby={greetingId}>
      <QuizIllustration />
      <h2 id={greetingId} className={styles.greeting}>
        {meQuery.isPending ? (
          <>
            {/* Имя приходит с аккаунтом: пока его нет, на месте приветствия скелетон по высоте строки */}
            <span className="sr-only">Здравствуйте!</span>
            <Skeleton
              className="h-[1.3em] rounded-(--sl-radius-pill) bg-white/20"
              containerClassName="w-44 max-w-full"
            />
          </>
        ) : (
          getQuizGreeting(me ?? null)
        )}
      </h2>
      {meQuery.isPending ? (
        <QuizStatus>Готовим вопросы…</QuizStatus>
      ) : meQuery.isError ? (
        <QuizRetry
          title="Не удалось открыть подбор"
          error={meQuery.error}
          isPending={meQuery.isFetching}
          onRetry={() => void meQuery.refetch()}
        />
      ) : me && (view === 'organization' || view === 'admin') ? (
        <AccountShortcuts me={me} />
      ) : me ? (
        <ParticipantQuiz
          key={me.id}
          userId={me.id}
          sports={sportsQuery.data ?? []}
          sportsReady={!sportsQuery.isPending && !sportsQuery.isError}
          sportsError={sportsQuery.error}
          onRetrySports={retrySports}
        />
      ) : (
        <GuestQuiz
          sports={sportsQuery.data ?? []}
          sportsReady={!sportsQuery.isPending && !sportsQuery.isError}
          sportsError={sportsQuery.error}
          onRetrySports={retrySports}
        />
      )}
    </section>
  );
};
