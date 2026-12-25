'use client';

import { ParticipantBadges, SKILL_LEVEL_LABELS, type IEvent } from '@/entities/event';
import { cn } from '@/shared/lib/cn';
import { useParticipationPages } from '../model/useParticipationPages';
import { ParticipationListFrame } from './ParticipationListFrame';

export interface IParticipantsListProps {
  eventId: number;
  event: Pick<IEvent, 'participantsCount' | 'maxParticipants'>;
  className?: string;
}

/** Рендерит состав с уровнями участников для организатора; число занятых мест берёт из той же выдачи состава. */
export const ParticipantsList = ({ eventId, event, className }: IParticipantsListProps) => {
  const pages = useParticipationPages(eventId, 'confirmed');
  const { items } = pages;

  return (
    <ParticipationListFrame
      id={`participants-${eventId}`}
      title="Участники"
      pages={pages}
      className={className}
      loadingLabel="Загружаем участников"
      skeletonClassName="h-28 w-full rounded-xl"
      skeletonContainerClassName="grid tablet-sm:grid-cols-2"
      errorTitle="Не удалось загрузить участников"
      emptyText="Пока никто не записался. Когда появятся участники, их имена будут здесь."
      note={
        event.maxParticipants != null && (
          <p>
            Занято мест: {pages.query.data ? pages.total : event.participantsCount} из {event.maxParticipants}
          </p>
        )
      }
    >
      <ul className="grid gap-3 tablet-sm:grid-cols-2">
        {items.map((participation) => (
          <li
            key={participation.id}
            className={cn(
              'flex min-h-11 min-w-0 flex-col items-start gap-2 rounded-xl border border-zinc-200 bg-background px-4 py-3',
              'text-body-large wrap-break-word text-foreground',
            )}
          >
            {participation.user.name}
            <p className="text-base text-zinc-600">
              Уровень: {participation.level ? SKILL_LEVEL_LABELS[participation.level] : 'не указан'}
            </p>
            <ParticipantBadges participation={participation} showOrganizerHint />
            {participation.message && (
              <div className="flex min-w-0 flex-col gap-1">
                <p className="text-base font-medium text-zinc-600">Сообщение</p>
                <p className="whitespace-pre-line">{participation.message}</p>
              </div>
            )}
            {participation.answer && (
              <div className="flex min-w-0 flex-col gap-1">
                <p className="text-base font-medium text-zinc-600">Ответ на вопрос</p>
                <p className="whitespace-pre-line">{participation.answer}</p>
              </div>
            )}
          </li>
        ))}
      </ul>
    </ParticipationListFrame>
  );
};
