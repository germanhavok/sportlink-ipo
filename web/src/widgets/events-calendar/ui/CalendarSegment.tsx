'use client';

import { cn } from '@/shared/lib/cn';
import { ToggleButton } from '@heroui/react';
import type { ReactNode } from 'react';

/** Фокус по контракту дизайна: рамка толщиной `--sl-focus-width` цвета `--focus` с отступом `--sl-focus-offset`. */
export const focusRingClassName =
  'outline-none focus-visible:outline-solid focus-visible:outline-(length:--sl-focus-width) focus-visible:outline-offset-(--sl-focus-offset) focus-visible:outline-focus focus-visible:ring-0';

/** Кнопки страниц списка: не ниже 48px, с фокусом по контракту дизайна. */
export const paginationControlClassName = cn('min-h-12 min-w-12 text-base', focusRingClassName);

/** На телефоне номера страниц не помещаются в строку — остаются «Назад», «N из M» и «Вперёд». */
export const paginationContentClassName = 'w-full justify-between tablet-sm:w-auto';
export const paginationPageItemClassName = 'hidden tablet-sm:inline-flex';
export const paginationCompactItemClassName = 'px-2 whitespace-nowrap tabular-nums tablet-sm:hidden';

/** Подложка группы переключателей: видна во всех темах, в контрастных — за счёт рамки. */
export const segmentGroupClassName = 'flex max-w-full flex-wrap gap-1 rounded-3xl border border-border bg-surface p-1';

interface ICalendarSegmentProps {
  isSelected: boolean;
  onPress: () => void;
  children: ReactNode;
  className?: string;
}

/**
 * Рендерит пункт переключателя календаря высотой не меньше 48px с `aria-pressed`.
 * Выбор управляется снаружи: нажатие только вызывает `onPress`, повторное нажатие на выбранный пункт его не снимает.
 */
export const CalendarSegment = ({ isSelected, onPress, children, className }: ICalendarSegmentProps) => (
  <ToggleButton
    isSelected={isSelected}
    onPress={onPress}
    className={cn(
      'h-auto min-h-12 rounded-full bg-transparent px-4 text-base font-medium whitespace-normal text-foreground',
      'not-data-[selected=true]:hover:bg-surface-secondary',
      'data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground',
      focusRingClassName,
      className,
    )}
  >
    {children}
  </ToggleButton>
);
