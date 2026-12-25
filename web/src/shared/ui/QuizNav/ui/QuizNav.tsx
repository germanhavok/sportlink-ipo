'use client';

import { cn } from '@/shared/lib/cn';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { ArrowLeft } from '@gravity-ui/icons';
import { Button, Tooltip } from '@heroui/react';
import { useEffect, useRef, useState } from 'react';
import styles from './QuizNav.module.css';

const TOUCH_HINT_MS = 5000;

export interface IQuizNavProps {
  /** Переход к предыдущему шагу; без него кнопки «Назад» нет (первый шаг). */
  onBack?: () => void;
  /** Переход дальше. При `nextType="submit"` можно не передавать — сработает отправка формы. */
  onNext?: () => void;
  nextLabel?: string;
  backLabel?: string;
  nextType?: 'button' | 'submit';
  /** Ответ шага не готов: кнопка остаётся в фокусе, но не срабатывает и объясняет причину подсказкой. */
  isNextDisabled?: boolean;
  /** Идёт сохранение: обе кнопки ждут, «Дальше» показывает ожидание. */
  isPending?: boolean;
  /** Почему «Дальше» недоступна. */
  hint?: string;
  className?: string;
}

/**
 * Рендерит навигацию шага «Назад» / «Дальше» высотой не меньше 48px.
 * Недоступная «Дальше» остаётся в порядке фокуса с `aria-disabled`. Подсказка не загромождает шаг заранее:
 * она появляется у кнопки при наведении или фокусе с клавиатуры, а на сенсорном экране — после нажатия на пять секунд.
 */
export const QuizNav = ({
  onBack,
  onNext,
  nextLabel = 'Дальше',
  backLabel = 'Назад',
  nextType = 'button',
  isNextDisabled = false,
  isPending = false,
  hint = 'Заполните этот шаг, чтобы перейти дальше.',
  className,
}: IQuizNavProps) => {
  const isBlocked = isNextDisabled || isPending;
  const canShowHint = isNextDisabled && !isPending && Boolean(hint);
  const [hintState, setHintState] = useState({ canShowHint, isOpen: false });
  const touchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (hintState.canShowHint !== canShowHint) {
    setHintState({ canShowHint, isOpen: false });
  }

  useEffect(
    () => () => {
      if (touchTimerRef.current !== null) clearTimeout(touchTimerRef.current);
    },
    [canShowHint],
  );

  const changeHintOpen = (isOpen: boolean) => {
    if (touchTimerRef.current !== null) {
      clearTimeout(touchTimerRef.current);
      touchTimerRef.current = null;
    }
    setHintState({ canShowHint, isOpen });
  };

  return (
    <div className={cn(styles.nav, className)}>
      {onBack && (
        <Button
          type="button"
          className={cn(secondaryButtonClassName, styles.button)}
          isDisabled={isPending}
          onPress={onBack}
        >
          <ArrowLeft aria-hidden="true" />
          {backLabel}
        </Button>
      )}
      <Tooltip
        delay={0}
        closeDelay={0}
        isDisabled={!canShowHint}
        isOpen={canShowHint && hintState.isOpen}
        onOpenChange={changeHintOpen}
      >
        <Button
          type={isBlocked ? 'button' : nextType}
          className={cn(primaryButtonClassName, styles.button, styles.next)}
          aria-disabled={isBlocked || undefined}
          data-blocked={isNextDisabled || undefined}
          isPending={isPending}
          onPress={(event) => {
            if (!isBlocked) {
              onNext?.();
              return;
            }
            if (!canShowHint) return;
            changeHintOpen(true);
            if (event.pointerType === 'touch') {
              touchTimerRef.current = setTimeout(() => {
                touchTimerRef.current = null;
                setHintState({ canShowHint, isOpen: false });
              }, TOUCH_HINT_MS);
            }
          }}
        >
          {nextLabel}
        </Button>
        <Tooltip.Content placement="top end" className={styles.hint}>
          {hint}
        </Tooltip.Content>
      </Tooltip>
    </div>
  );
};
