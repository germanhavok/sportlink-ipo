import { CircleCheckFill, CircleInfoFill, CircleMinusFill, CircleXmarkFill, ClockFill } from '@gravity-ui/icons';
import { ComponentType, SVGProps } from 'react';

/**
 * Смысловой оттенок статуса. Подписи доменных статусов (запись, мероприятие, организация)
 * задают сущности — здесь только оформление.
 */
export type IStatusBadgeTone = 'success' | 'warning' | 'danger' | 'neutral' | 'info';

export type IStatusBadgeIcon = ComponentType<SVGProps<SVGSVGElement>>;

/** Иконка по умолчанию: статус различим по форме, даже если цвет не виден. */
export const STATUS_BADGE_ICONS: Record<IStatusBadgeTone, IStatusBadgeIcon> = {
  success: CircleCheckFill,
  warning: ClockFill,
  danger: CircleXmarkFill,
  neutral: CircleMinusFill,
  info: CircleInfoFill,
};

/** Цвет HeroUI `Chip`: его soft-токены уже подобраны для светлой и тёмной темы. */
export const STATUS_BADGE_CHIP_COLORS = {
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  neutral: 'default',
  info: 'accent',
} as const satisfies Record<IStatusBadgeTone, string>;

export const getStatusBadgeIcon = (tone: IStatusBadgeTone, icon?: IStatusBadgeIcon): IStatusBadgeIcon =>
  icon ?? STATUS_BADGE_ICONS[tone];
