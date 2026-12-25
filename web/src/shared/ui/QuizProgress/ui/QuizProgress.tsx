'use client';

import { cn } from '@/shared/lib/cn';
import { getStepProgress } from '@/shared/lib/selection';
import { ProgressBar } from '@heroui/react';
import styles from './QuizProgress.module.css';

export interface IQuizProgressProps {
  /** Номер текущего шага, с единицы. */
  current: number;
  total: number;
  /** Доступное имя индикатора. */
  label?: string;
  className?: string;
}

/**
 * Показывает прогресс шагов отдельными скруглёнными сегментами и подписью «Шаг 2 из 4».
 * Ставится вверху экрана вопроса в модалке квиза и только на шагах-вопросах — до старта квиза его нет.
 * Для экранного диктора это один `progressbar` со значением шага; сегменты декоративны.
 */
export const QuizProgress = ({ current, total, label = 'Ход ответов', className }: IQuizProgressProps) => {
  const progress = getStepProgress(current, total);

  return (
    <ProgressBar
      aria-label={label}
      minValue={0}
      maxValue={progress.total}
      value={progress.current}
      valueLabel={progress.text}
      className={cn(styles.progress, className)}
    >
      <div className={styles.segments} aria-hidden="true">
        {Array.from({ length: progress.total }, (_, index) => (
          <span key={index} className={styles.segment} data-done={index < progress.current || undefined} />
        ))}
      </div>
      <ProgressBar.Output className={styles.output} />
    </ProgressBar>
  );
};
