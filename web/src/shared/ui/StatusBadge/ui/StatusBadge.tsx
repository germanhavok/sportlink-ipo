import { cn } from '@/shared/lib/cn';
import { Chip } from '@heroui/react';
import { createElement, ReactNode } from 'react';
import {
  getStatusBadgeIcon,
  IStatusBadgeIcon,
  IStatusBadgeTone,
  STATUS_BADGE_CHIP_COLORS,
} from '../model/statusBadgeTone';

export interface IStatusBadgeProps {
  tone: IStatusBadgeTone;
  /** Текст статуса — обязателен: цвет и иконка только дополняют его. */
  children: ReactNode;
  /** Своя иконка вместо иконки по `tone`. */
  icon?: IStatusBadgeIcon;
  /** `lg` — для статуса в шапке страницы или карточки. */
  size?: 'md' | 'lg';
  className?: string;
}

const SIZE_CLASS_NAMES = {
  md: 'gap-1.5 px-3 py-1 text-base leading-6',
  lg: 'gap-2 px-4 py-2 text-body-large leading-8',
};

const ICON_SIZES = { md: 18, lg: 22 };

/**
 * Значок статуса: «Вы записаны», «Заявка на рассмотрении», «Мероприятие отменено».
 * Текст всегда основного цвета (контраст выше AA в обеих темах), оттенок — у фона и иконки.
 * Длинный текст с причиной переносится, иконка остаётся у первой строки.
 */
export const StatusBadge = ({ tone, children, icon, size = 'md', className }: IStatusBadgeProps) => {
  const iconSize = ICON_SIZES[size];

  return (
    <Chip
      color={STATUS_BADGE_CHIP_COLORS[tone]}
      variant="soft"
      className={cn(
        'max-w-full shrink items-start rounded-2xl font-medium wrap-break-word text-foreground',
        SIZE_CLASS_NAMES[size],
        className,
      )}
    >
      {/* createElement: иконка выбирается по пропсам, а не объявляется во время рендера. */}
      {createElement(getStatusBadgeIcon(tone, icon), {
        width: iconSize,
        height: iconSize,
        className: cn('shrink-0 text-(--chip-fg)', size === 'md' ? 'mt-0.75' : 'mt-1.25'),
        'aria-hidden': true,
      })}
      <Chip.Label className="min-w-0 px-0 text-foreground">{children}</Chip.Label>
    </Chip>
  );
};
