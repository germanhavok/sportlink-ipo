import { cn } from '@/shared/lib/cn';
import { Skeleton } from '@/shared/ui/Skeleton';

export type IFieldSkeletonVariant = 'input' | 'textarea' | 'chips' | 'cards' | 'toggle' | 'stepper';

export interface IFieldSkeletonProps {
  /** Форма будущего поля: однострочное, многострочное, ряд чипов, карточки, переключатель, счётчик. */
  variant?: IFieldSkeletonVariant;
  /** Подпись поля: попадает в `aria-label` и говорит, что именно загружается. */
  label?: string;
  /** Показывать ли заглушку подписи над полем. */
  hasLabel?: boolean;
  /** Показывать ли заглушку подсказки под полем. */
  hasDescription?: boolean;
  /** Сколько чипов или карточек рисовать для `chips` и `cards`. */
  count?: number;
  className?: string;
}

/** Заглушка поля формы на время загрузки его значения или вариантов: подпись, тело нужной высоты, подсказка. */
export const FieldSkeleton = ({
  variant = 'input',
  label,
  hasLabel = true,
  hasDescription = false,
  count = 4,
  className,
}: IFieldSkeletonProps) => {
  const ariaLabel = label ? `Загружаем поле «${label}»` : 'Загружаем поле';

  return (
    <div role="status" aria-label={ariaLabel} className={cn('flex w-full flex-col gap-1.5', className)}>
      {hasLabel && variant !== 'toggle' && (
        <Skeleton className="h-5 w-32 rounded-(--sl-radius-control)" containerClassName="w-32 max-w-full" />
      )}
      {variant === 'input' && <Skeleton className="h-12 w-full rounded-(--sl-radius-control)" />}
      {variant === 'textarea' && <Skeleton className="h-32 w-full rounded-(--sl-radius-control)" />}
      {variant === 'stepper' && (
        <Skeleton className="h-12 w-full rounded-(--sl-radius-control)" containerClassName="w-full max-w-xs" />
      )}
      {variant === 'toggle' && <Skeleton className="h-11 w-full rounded-(--sl-radius-control)" />}
      {variant === 'chips' && (
        <Skeleton inline count={count} className="h-11 min-w-24 rounded-full" containerClassName="flex-wrap gap-2" />
      )}
      {variant === 'cards' && (
        <Skeleton
          inline
          count={count}
          className="h-12 min-w-36 rounded-(--sl-radius-control)"
          containerClassName="flex-wrap gap-2"
        />
      )}
      {hasDescription && (
        <Skeleton className="h-4 w-48 rounded-(--sl-radius-control)" containerClassName="max-w-full" />
      )}
      <span className="sr-only">{ariaLabel}</span>
    </div>
  );
};
