'use client';

import { getParticipantAccess } from '@/entities/account';
import { useProfileQuestionModalStore } from '@/features/participant-profile';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getMyProfileQueryOptions } from '@/shared/api/profile/api/getMyProfile';
import { cn } from '@/shared/lib/cn';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { CircleCheck, TriangleExclamationFill } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import { useEffect, useId } from 'react';
import { getMatchAccuracyView } from '../model/matchAccuracy';
import styles from './MatchAccuracy.module.css';

export interface IMatchAccuracyProps {
  className?: string;
}

/**
 * Рендерит панель заполнения профиля под шапкой только для участника с неполной анкетой.
 * Показывает, сколько вопросов осталось и зачем отвечать, — без процента «точности», которого API не считает.
 * Ждёт успешной загрузки аккаунта и профиля, открывает следующий вопрос и показывает результат ответа.
 * При уходе из основного раздела сбрасывает отметку сохранённого ответа.
 */
export const MatchAccuracy = ({ className }: IMatchAccuracyProps) => {
  const pathname = usePathname();
  const titleId = useId();
  const meQuery = useQuery(getMeQueryOptions());
  const isParticipant =
    meQuery.isSuccess && getParticipantAccess({ me: meQuery.data, isLoading: meQuery.isPending }) === 'allowed';
  const profileQuery = useQuery(getMyProfileQueryOptions({ enabled: isParticipant }));
  const openQuestion = useProfileQuestionModalStore((store) => store.open);
  const hasAnswered = useProfileQuestionModalStore((store) => store.hasAnswered);

  useEffect(() => () => useProfileQuestionModalStore.setState({ hasAnswered: false }), []);

  if (pathname === '/' || pathname === '/welcome') {
    return null;
  }

  // Место резервируем, только когда аккаунт уже известен как участник: гостям, админам и организациям
  // панель не нужна, и скелетон на время загрузки аккаунта сдвигал бы всю страницу
  if (isParticipant && profileQuery.isPending) {
    return (
      <div className={className} role="status" aria-busy="true" aria-label="Загружаем анкету">
        <Skeleton className="h-60 w-full rounded-(--sl-radius-card) tablet-md:h-48" />
      </div>
    );
  }

  if (!isParticipant || !profileQuery.isSuccess || !profileQuery.data) {
    return null;
  }

  const view = getMatchAccuracyView(profileQuery.data);
  if (view.isComplete) {
    return null;
  }
  const { question } = view;

  return (
    <div className={className}>
      <section aria-labelledby={titleId} className={styles.notice}>
        <TriangleExclamationFill width={34} height={34} className={styles.icon} aria-hidden="true" />
        <div className={styles.content}>
          <h2 id={titleId} className={styles.title}>
            {view.title}
          </h2>
          <p className={styles.hint}>{view.hint}</p>
          {hasAnswered && (
            <p role="status" className={styles.saved}>
              <CircleCheck width={18} height={18} aria-hidden="true" />
              Ответ сохранён
            </p>
          )}
        </div>
        <div className={styles.actions}>
          {question && view.actionLabel && (
            <Button
              type="button"
              className={cn(primaryButtonClassName, styles.action)}
              onPress={() => openQuestion(question)}
            >
              {view.actionLabel}
            </Button>
          )}
          <p className={styles.remaining}>{view.remainingText}</p>
        </div>
      </section>
    </div>
  );
};
