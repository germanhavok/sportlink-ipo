'use client';

import { cn } from '@/shared/lib/cn';
import {
  ghostButtonClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from '@/shared/ui/styles/buttonClassNames';
import { ArrowLeft } from '@gravity-ui/icons';
import { Button, ProgressBar, Tooltip } from '@heroui/react';
import { FormEvent, ReactNode, useEffect, useId, useRef, useState } from 'react';
import {
  canGoNext,
  canSkipStep,
  getNextStepId,
  getPrevStepId,
  getStepPosition,
  resolveCurrentStepId,
} from '../model/steps';
import type { IWizardStep } from '../model/types';

export interface IWizardProps {
  steps: IWizardStep[];
  /** Текущий шаг (управляемый режим). Без него мастер сам помнит шаг, начиная с `defaultStepId` или первого. */
  stepId?: string;
  defaultStepId?: string;
  onStepChange?: (stepId: string) => void;
  /**
   * Шаг заполнен верно — иначе «Далее» недоступна. Обычно вычисляется из внешнего состояния:
   * выбран ли вариант, `!fieldState.invalid` нужных полей и т. п.
   */
  canProceed?: boolean;
  /**
   * Проверка перед переходом дальше (и перед отправкой на последнем шаге): `false` — остаться на шаге.
   * С react-hook-form: `(stepId) => trigger(STEP_FIELDS[stepId])` — ошибки появятся у полей этого шага.
   * Отклонённый промис мастер глушит и остаётся на шаге — сообщение об ошибке показывайте сами.
   */
  validateStep?: (stepId: string) => boolean | Promise<boolean>;
  /** Нажали «Пропустить» на необязательном шаге: можно очистить его поля. */
  onSkip?: (stepId: string) => void;
  /**
   * Финальное действие на последнем шаге. С react-hook-form — `handleSubmit(onValid)`; промис держит кнопку в ожидании.
   * Ошибки отправки обрабатывайте внутри и показывайте через `footer` (`ErrorAlert`): отклонённый промис мастер глушит.
   */
  onSubmit: () => unknown;
  /** Текст финальной кнопки: «Опубликовать», «Записаться». */
  submitLabel?: string;
  /** Внешний признак отправки (например, `isPending` мутации), если она идёт дольше `onSubmit`. */
  isSubmitting?: boolean;
  /** Подсказка, почему «Далее» недоступна. */
  blockedHint?: string;
  /** Уровень заголовка шага: `h1`, если мастер — главное содержимое страницы. */
  headingLevel?: 'h1' | 'h2';
  /** Содержимое под полями шага, например `ErrorAlert` с ошибкой отправки. */
  footer?: ReactNode;
  className?: string;
}

interface INextStepButtonProps {
  canProceed: boolean;
  isBusy: boolean;
  blockedHint: string;
  className: string;
  children: ReactNode;
}

/**
 * Рендерит кнопку перехода и объясняет блокировку при наведении или фокусе с клавиатуры.
 * На сенсорном экране показывает подсказку после нажатия на пять секунд и очищает таймер при размонтировании.
 */
const NextStepButton = ({ canProceed, isBusy, blockedHint, className, children }: INextStepButtonProps) => {
  const canShowHint = !canProceed && !isBusy;
  const [hintState, setHintState] = useState({ canShowHint, isOpen: false });
  const hintTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (hintState.canShowHint !== canShowHint) {
    setHintState({ canShowHint, isOpen: false });
  }

  useEffect(
    () => () => {
      if (hintTimeoutRef.current !== null) {
        clearTimeout(hintTimeoutRef.current);
      }
    },
    [canShowHint],
  );

  const changeHintOpen = (isOpen: boolean) => {
    if (hintTimeoutRef.current !== null) {
      clearTimeout(hintTimeoutRef.current);
      hintTimeoutRef.current = null;
    }
    setHintState({ canShowHint, isOpen });
  };

  return (
    <Tooltip
      delay={0}
      closeDelay={0}
      isDisabled={!canShowHint}
      isOpen={canShowHint && hintState.isOpen}
      onOpenChange={changeHintOpen}
    >
      <Button
        type={canProceed ? 'submit' : 'button'}
        className={cn(
          className,
          !canProceed && 'cursor-not-allowed opacity-50 hover:bg-foreground hover:text-background',
        )}
        aria-disabled={!canProceed || isBusy || undefined}
        isPending={isBusy}
        onPress={(event) => {
          if (!canShowHint) {
            return;
          }
          changeHintOpen(true);
          if (event.pointerType === 'touch') {
            hintTimeoutRef.current = setTimeout(() => {
              hintTimeoutRef.current = null;
              setHintState({ canShowHint, isOpen: false });
            }, 5000);
          }
        }}
      >
        {children}
      </Button>
      <Tooltip.Content placement="top end" className="max-w-64 px-3 py-2 text-base">
        {blockedHint}
      </Tooltip.Content>
    </Tooltip>
  );
};

/**
 * Мастер «один вопрос за раз»: заголовок шага, «Шаг 2 из 5», полоса прогресса, «Назад» / «Далее» / финальная кнопка.
 *
 * Рендерится только текущий шаг, поэтому данные держите снаружи — в `useForm` над мастером
 * (поля без `shouldUnregister` сохраняют значения после размонтирования). Мастер сам рисует `<form>`:
 * Enter в поле работает как «Далее», на последнем шаге — как отправка. Не оборачивайте его в ещё одну форму.
 * При смене шага переводит фокус на заголовок. Заблокированный переход объясняет подсказкой у кнопки.
 */
export const Wizard = ({
  steps,
  stepId,
  defaultStepId,
  onStepChange,
  canProceed = true,
  validateStep,
  onSkip,
  onSubmit,
  submitLabel = 'Готово',
  isSubmitting = false,
  blockedHint = 'Ответьте на вопрос этого шага, чтобы продолжить.',
  headingLevel = 'h2',
  footer,
  className,
}: IWizardProps) => {
  const [innerStepId, setInnerStepId] = useState(defaultStepId);
  const [isWorking, setIsWorking] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shownStepIdRef = useRef<string | null>(null);
  const baseId = useId();

  const currentStepId = resolveCurrentStepId(steps, stepId ?? innerStepId);
  const currentStep = steps.find((step) => step.id === currentStepId);
  const position = currentStepId ? getStepPosition(steps, currentStepId) : null;

  useEffect(() => {
    if (shownStepIdRef.current !== null && shownStepIdRef.current !== currentStepId) {
      headingRef.current?.focus();
    }
    shownStepIdRef.current = currentStepId;
  }, [currentStepId]);

  if (!currentStep || !position) {
    return null;
  }

  const isBusy = isWorking || isSubmitting;
  const isNextEnabled = canGoNext({ isStepValid: canProceed, isBusy });
  const isSkippable = canSkipStep(steps, currentStep.id);
  const prevStepId = getPrevStepId(steps, currentStep.id);
  const counterId = `${baseId}-counter`;
  const Heading = headingLevel;

  const goTo = (nextStepId: string) => {
    if (stepId === undefined) {
      setInnerStepId(nextStepId);
    }
    onStepChange?.(nextStepId);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isNextEnabled) {
      return;
    }

    setIsWorking(true);
    try {
      if (validateStep && !(await validateStep(currentStep.id))) {
        return;
      }

      const nextStepId = getNextStepId(steps, currentStep.id);
      if (nextStepId === null) {
        await onSubmit();
        return;
      }
      goTo(nextStepId);
    } catch {
      return;
    } finally {
      setIsWorking(false);
    }
  };

  const handleBack = () => {
    if (isBusy || prevStepId === null) {
      return;
    }
    goTo(prevStepId);
  };

  const handleSkip = () => {
    const nextStepId = getNextStepId(steps, currentStep.id);
    if (isBusy || nextStepId === null) {
      return;
    }
    onSkip?.(currentStep.id);
    goTo(nextStepId);
  };

  return (
    <form
      noValidate
      aria-labelledby={`${baseId}-title`}
      className={cn('flex flex-col gap-6 rounded-xl bg-background p-5 tablet-md:p-8', className)}
      onSubmit={handleSubmit}
    >
      <ProgressBar
        aria-label="Ход заполнения"
        minValue={0}
        maxValue={position.total}
        value={position.number}
        valueLabel={`Шаг ${position.number} из ${position.total}`}
        className="flex flex-col gap-2"
      >
        <ProgressBar.Output id={counterId} className="text-base font-medium text-zinc-600" />
        <ProgressBar.Track className="h-2 rounded-full bg-zinc-200">
          <ProgressBar.Fill className="rounded-full bg-accent" />
        </ProgressBar.Track>
      </ProgressBar>

      <div className="flex flex-col gap-2">
        <Heading
          ref={headingRef}
          id={`${baseId}-title`}
          tabIndex={-1}
          aria-describedby={counterId}
          className="text-subtitle font-semibold wrap-break-word text-foreground outline-none tablet-sm:text-title"
        >
          {currentStep.title}
          {currentStep.isOptional && (
            <>
              <span className="sr-only">, </span>
              <span className="ml-2 text-base font-normal tracking-normal text-zinc-600">необязательно</span>
            </>
          )}
        </Heading>
        {currentStep.description && (
          <div className="max-w-prose text-body-large text-zinc-700">{currentStep.description}</div>
        )}
      </div>

      <div key={currentStep.id} className="flex flex-col gap-4">
        {currentStep.content}
      </div>

      {footer}

      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 tablet-sm:flex-row tablet-sm:items-center">
          {prevStepId !== null && (
            <Button
              type="button"
              className={cn(secondaryButtonClassName, 'w-full tablet-sm:mr-auto tablet-sm:w-auto')}
              aria-disabled={isBusy || undefined}
              onPress={handleBack}
            >
              <ArrowLeft width={18} height={18} aria-hidden="true" />
              Назад
            </Button>
          )}
          {isSkippable && (
            <Button
              type="button"
              className={cn(
                ghostButtonClassName,
                'w-full tablet-sm:w-auto',
                prevStepId === null && 'tablet-sm:ml-auto',
              )}
              aria-disabled={isBusy || undefined}
              onPress={handleSkip}
            >
              Пропустить
            </Button>
          )}
          <NextStepButton
            key={currentStep.id}
            canProceed={canProceed}
            isBusy={isBusy}
            blockedHint={blockedHint}
            className={cn(
              primaryButtonClassName,
              'w-full tablet-sm:w-auto',
              prevStepId === null && !isSkippable && 'tablet-sm:ml-auto',
            )}
          >
            {position.isLast ? (isBusy ? 'Отправляем…' : submitLabel) : 'Далее'}
          </NextStepButton>
        </div>
      </div>
    </form>
  );
};
