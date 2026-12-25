import type { IPublicInterest } from '@/shared/api/publicProfiles/types';
import { cn } from '@/shared/lib/cn';

const levelLabels = { beginner: 'Начинающий', intermediate: 'Средний уровень', advanced: 'Продвинутый' };

export interface IPublicInterestsProps {
  interests: IPublicInterest[];
  className?: string;
}

/**
 * Показывает только интересы и уровни, разрешённые публичной проекцией API.
 * Чипы на мягком акценте; прозрачная рамка в контрастных темах становится видимой границей.
 */
export const PublicInterests = ({ interests, className }: IPublicInterestsProps) => (
  <ul className={cn('flex flex-wrap gap-2', className)} aria-label="Спортивные интересы">
    {interests.map(({ sport, level }) => (
      <li
        key={sport.id}
        className="max-w-full rounded-full border border-transparent bg-(--sl-accent-soft) px-4 py-2 text-base text-(--sl-accent-soft-foreground) wrap-anywhere"
      >
        <span className="font-semibold">{sport.name}</span>
        {level ? ` · ${levelLabels[level]}` : ''}
      </li>
    ))}
  </ul>
);
