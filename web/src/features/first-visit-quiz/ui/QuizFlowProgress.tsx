import { QuizProgress } from '@/shared/ui/QuizProgress';
import styles from './QuizFlowModal.module.css';

export interface IQuizFlowProgressProps {
  /** Номер текущего шага, с единицы. */
  current: number;
  total: number;
}

/** Прогресс квиза сверху экрана: остаётся на виду, пока прокручивается длинный вопрос. */
export const QuizFlowProgress = ({ current, total }: IQuizFlowProgressProps) => (
  <div className={styles.progress}>
    <QuizProgress current={current} total={total} />
  </div>
);
