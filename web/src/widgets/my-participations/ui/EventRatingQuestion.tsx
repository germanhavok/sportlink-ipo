'use client';

import { getApiErrorMessage } from '@/shared/api/errors';
import type { IEventRating } from '@/shared/api/participations/model/types';
import { getPostEventFeedbackMutationOptions } from '@/shared/api/recommendations/api/postEventFeedback';
import { cn } from '@/shared/lib/cn';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';

const ANSWERS: { value: IEventRating; icon: string; label: string }[] = [
  { value: 'liked', icon: '👍', label: 'Да' },
  { value: 'disliked', icon: '👎', label: 'Нет' },
];

export interface IEventRatingQuestionProps {
  eventId: number;
  eventTitle: string;
  /** Уже данный ответ: вместо вопроса показываем благодарность. */
  rating: IEventRating | null;
}

/**
 * «Понравилось?» после прошедшей встречи — одно касание, которое уточняет подборку.
 * Использует оценку сервера; после ответа показывает благодарность и обновляет записи и подборку.
 */
export const EventRatingQuestion = ({ eventId, eventTitle, rating: savedRating }: IEventRatingQuestionProps) => {
  const queryClient = useQueryClient();
  const questionId = useId();
  const thanksRef = useRef<HTMLParagraphElement>(null);
  const [answeredHere, setAnsweredHere] = useState<IEventRating | null>(null);
  const rating = savedRating ?? answeredHere;

  const feedback = useMutation(
    getPostEventFeedbackMutationOptions({
      onSuccess: (data) => {
        if (data.type !== 'liked' && data.type !== 'disliked') return;
        setAnsweredHere(data.type);
        void queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetMyParticipations] });
        void queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetRecommendedEvents] });
      },
    }),
  );

  useEffect(() => {
    if (answeredHere) thanksRef.current?.focus();
  }, [answeredHere]);

  if (rating) {
    return (
      <p
        ref={thanksRef}
        tabIndex={-1}
        role="status"
        className="flex items-center gap-2 rounded-xl bg-zinc-100 px-4 py-3 text-base font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-foreground"
      >
        <span aria-hidden="true">{rating === 'liked' ? '👍' : '👎'}</span>
        Спасибо! Учтём в подборке
      </p>
    );
  }

  const answer = (type: IEventRating) => {
    if (feedback.isPending) return;
    feedback.mutate({ eventId, body: { type } });
  };

  return (
    <div role="group" aria-labelledby={questionId} className="flex flex-col gap-3 border-t border-zinc-200 pt-4">
      <p id={questionId} className="text-base font-semibold text-foreground">
        Понравилось?<span className="sr-only"> {eventTitle}</span>
      </p>
      <div className="flex flex-wrap gap-2">
        {ANSWERS.map((item) => (
          <button
            key={item.value}
            type="button"
            className={cn(secondaryButtonClassName, 'min-w-28')}
            disabled={feedback.isPending}
            aria-busy={feedback.isPending && feedback.variables?.body.type === item.value}
            onClick={() => answer(item.value)}
          >
            <span aria-hidden="true">{item.icon}</span>
            {item.label}
          </button>
        ))}
      </div>
      {feedback.isPending && (
        <p role="status" className="text-base text-zinc-600">
          Сохраняем ответ…
        </p>
      )}
      {feedback.isError && (
        <ErrorAlert title="Не удалось сохранить ответ" message={getApiErrorMessage(feedback.error)} />
      )}
    </div>
  );
};
