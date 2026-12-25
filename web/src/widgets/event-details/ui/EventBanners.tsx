import { EVENT_STATUS_LABELS, JOIN_STATE_LABELS, type IEventDto, type IStatusView } from '@/entities/event';
import { cn } from '@/shared/lib/cn';
import { Alert } from '@heroui/react';

export interface IEventBannersProps {
  event: IEventDto;
  /** Момент сравнения со временем мероприятия; пока не известен, показываются только отмена и снятие. */
  now?: Date;
  className?: string;
}

interface IBanner {
  tone: IStatusView['tone'];
  title: string;
  reason?: string;
}

const ALERT_STATUSES = {
  neutral: 'default',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
} as const satisfies Record<IStatusView['tone'], 'default' | 'success' | 'warning' | 'danger'>;

/** Подложка и цвет заголовка баннера из статусных токенов контракта дизайна; рамка видна и в контрастных темах. */
const TONE_CLASS_NAMES: Record<IStatusView['tone'], { root: string; accent: string }> = {
  neutral: { root: 'bg-surface-secondary', accent: 'text-foreground' },
  success: { root: 'bg-(--sl-success-soft)', accent: 'text-(--sl-success)' },
  warning: { root: 'bg-(--sl-warning-soft)', accent: 'text-(--sl-warning)' },
  danger: { root: 'bg-(--sl-danger-soft)', accent: 'text-(--sl-danger)' },
};

const getBanner = (event: IEventDto, now: Date | undefined): IBanner | null => {
  if (event.status !== 'published') {
    const reason = (event.status === 'cancelled' ? event.cancelReason : event.moderationReason)?.trim();
    return {
      tone: event.status === 'cancelled' ? 'warning' : 'danger',
      title: EVENT_STATUS_LABELS[event.status],
      reason: reason || undefined,
    };
  }
  if (!now) return null;
  const startsAt = new Date(event.startsAt).getTime();
  const endsAt = new Date(event.endsAt ?? event.startsAt).getTime();
  if (endsAt <= now.getTime()) return { tone: 'neutral', title: 'Мероприятие прошло' };
  const isLateJoin =
    event.joinState === 'started_late_join_open' || (!!event.allowLateJoin && startsAt <= now.getTime());
  return isLateJoin ? { tone: 'success', title: JOIN_STATE_LABELS.started_late_join_open } : null;
};

/** Баннер над содержимым: отмена и снятие с причиной, «Уже идёт», «Мероприятие прошло». Обычное мероприятие баннера не имеет. */
export const EventBanners = ({ event, now, className }: IEventBannersProps) => {
  const banner = getBanner(event, now);
  if (!banner) return null;
  const tone = TONE_CLASS_NAMES[banner.tone];

  return (
    <Alert
      status={ALERT_STATUSES[banner.tone]}
      role={banner.tone === 'warning' || banner.tone === 'danger' ? 'alert' : 'status'}
      className={cn('w-full rounded-2xl border border-border shadow-none', tone.root, className)}
    >
      <Alert.Indicator className={tone.accent} />
      <Alert.Content>
        <Alert.Title className={cn('text-base font-semibold wrap-break-word', tone.accent)}>{banner.title}</Alert.Title>
        {banner.reason && (
          <Alert.Description className="text-base wrap-break-word text-foreground">
            Причина: {banner.reason}
          </Alert.Description>
        )}
      </Alert.Content>
    </Alert>
  );
};
