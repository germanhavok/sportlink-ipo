import { CircleCheck, CircleXmark, Clock, Lock, Persons } from '@gravity-ui/icons';
import type { ComponentType, SVGProps } from 'react';
import type {
  IActivityFormat,
  IEvent,
  IEventDto,
  IEventStatus,
  IFeedbackReason,
  IJoinState,
  ILocationType,
  IParticipationDto,
  IParticipationStatus,
  IRegistrationMode,
  ISkillLevel,
} from './types';

export const EVENT_FORMAT_LABELS = {
  open_group: 'Общий сбор',
  player_game: 'Игра с составом',
  head_to_head: 'Один на один',
  coached_session: 'Занятие с тренером',
  team: 'Командное',
} satisfies Record<IActivityFormat, string>;

export const REGISTRATION_MODE_LABELS = {
  free: 'Свободная запись',
  application: 'По заявке',
} satisfies Record<IRegistrationMode, string>;

export const EVENT_STATUS_LABELS = {
  published: 'Опубликовано',
  cancelled: 'Мероприятие отменено организатором',
  unpublished: 'Снято модератором',
  deleted: 'Удалено модератором',
} satisfies Record<IEventStatus, string>;

export const PARTICIPATION_STATUS_LABELS = {
  confirmed: 'Вы записаны',
  pending: 'Заявка на рассмотрении',
  rejected: 'Заявка отклонена',
  removed: 'Организатор исключил вас',
  cancelled: 'Запись отменена',
  waitlisted: 'В листе ожидания',
} satisfies Record<IParticipationStatus, string>;

export const SKILL_LEVEL_LABELS = {
  beginner: 'Новичок',
  intermediate: 'Любитель',
  advanced: 'Опытный',
} satisfies Record<ISkillLevel, string>;

export const LOCATION_TYPE_LABELS = {
  offline: 'Офлайн',
  online: 'Онлайн',
} satisfies Record<ILocationType, string>;

/** Причины «Не подходит» в порядке кнопок. */
export const FEEDBACK_REASON_LABELS = {
  too_far: 'Далеко',
  bad_time: 'Не то время',
  wrong_level: 'Не мой уровень',
  not_my_sport: 'Не мой спорт',
  other: 'Другое',
} satisfies Record<IFeedbackReason, string>;

export const JOIN_STATE_LABELS = {
  open: 'Запись открыта',
  closed: 'Запись закрыта',
  started_late_join_open: 'Уже идёт — можно присоединиться',
} satisfies Record<IJoinState, string>;

export const PARTICIPATION_BANNED_TEXT = 'Организатор ограничил вашу запись на это мероприятие';

export interface IStatusView {
  text: string;
  tone: 'neutral' | 'success' | 'warning' | 'danger';
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

const EVENT_STATUS_VIEWS = {
  published: { text: EVENT_STATUS_LABELS.published, tone: 'success', icon: CircleCheck },
  cancelled: { text: EVENT_STATUS_LABELS.cancelled, tone: 'warning', icon: CircleXmark },
  unpublished: { text: EVENT_STATUS_LABELS.unpublished, tone: 'danger', icon: Lock },
  deleted: { text: EVENT_STATUS_LABELS.deleted, tone: 'danger', icon: CircleXmark },
} satisfies Record<IEventStatus, IStatusView>;

const PARTICIPATION_STATUS_VIEWS = {
  confirmed: { text: PARTICIPATION_STATUS_LABELS.confirmed, tone: 'success', icon: CircleCheck },
  pending: { text: PARTICIPATION_STATUS_LABELS.pending, tone: 'warning', icon: Clock },
  rejected: { text: PARTICIPATION_STATUS_LABELS.rejected, tone: 'danger', icon: CircleXmark },
  removed: { text: PARTICIPATION_STATUS_LABELS.removed, tone: 'danger', icon: CircleXmark },
  cancelled: { text: PARTICIPATION_STATUS_LABELS.cancelled, tone: 'neutral', icon: CircleXmark },
  waitlisted: { text: PARTICIPATION_STATUS_LABELS.waitlisted, tone: 'warning', icon: Persons },
} satisfies Record<IParticipationStatus, IStatusView>;

/** Описывает статус мероприятия; отмена и модерация имеют приоритет над временем окончания. */
export const getEventStatusView = (
  event:
    | (Pick<IEventDto, 'status' | 'startsAt' | 'endsAt'> &
        Partial<Pick<IEventDto, 'cancelReason' | 'moderationReason' | 'joinState'>>)
    | Pick<IEvent, 'status' | 'startsAt' | 'endsAt'>,
  now: Date = new Date(),
): IStatusView => {
  const view = EVENT_STATUS_VIEWS[event.status];
  if (event.status !== 'published') {
    const reason =
      event.status === 'cancelled'
        ? 'cancelReason' in event
          ? event.cancelReason
          : undefined
        : 'moderationReason' in event
          ? event.moderationReason
          : undefined;
    return { ...view, text: reason?.trim() ? `${view.text}: ${reason.trim()}` : view.text };
  }
  if (new Date(event.endsAt ?? event.startsAt).getTime() <= now.getTime()) {
    return { text: 'Мероприятие прошло', tone: 'neutral', icon: Clock };
  }
  if ('joinState' in event && event.joinState === 'started_late_join_open') {
    return { text: JOIN_STATE_LABELS.started_late_join_open, tone: 'success', icon: CircleCheck };
  }
  return { ...view };
};

/** Добавляет причину отказа или исключения и отдельно показывает запрет повторной записи. */
export const getParticipationStatusView = (
  participation: Pick<IParticipationDto, 'status'> & Partial<Pick<IParticipationDto, 'decisionReason'>>,
  banned = false,
): IStatusView => {
  if (banned) return { text: PARTICIPATION_BANNED_TEXT, tone: 'danger', icon: Lock };
  const view = PARTICIPATION_STATUS_VIEWS[participation.status];
  const reason = participation.decisionReason?.trim();
  return {
    ...view,
    text:
      reason && (participation.status === 'rejected' || participation.status === 'removed')
        ? `${view.text}: ${reason}`
        : view.text,
  };
};
