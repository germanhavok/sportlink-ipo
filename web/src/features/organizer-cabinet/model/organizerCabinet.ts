import type { IEvent } from '@/entities/event';

type IEventTiming = Pick<IEvent, 'startsAt' | 'endsAt'>;
type IActionsEvent = Pick<IEvent, 'status' | 'startsAt' | 'endsAt'> &
  Partial<Pick<IEvent, 'cancelReason' | 'moderationReason'>>;
type IBookedEvent = Pick<IEvent, 'participantsCount' | 'pendingCount' | 'maxParticipants'>;

export interface IOrganizerActions {
  canEdit: boolean;
  canCancel: boolean;
  canModerateApplications: boolean;
  /** Подсказка, почему «Изменить» и «Отменить» неактивны; пусто, если доступны или недоступны по статусу. */
  editDisabledReason?: string;
  cancelDisabledReason?: string;
  /** Причина недоступности действий при снятии модератором или отмене. */
  statusNotice?: string;
}

export const EVENT_STARTED_HINT = 'Мероприятие уже началось — изменить или отменить его нельзя';

const hasStarted = (event: IEventTiming, now: Date) => new Date(event.startsAt).getTime() <= now.getTime();
const hasEnded = (event: IEventTiming, now: Date) =>
  new Date(event.endsAt ?? event.startsAt).getTime() <= now.getTime();

/** Мероприятие ещё не закончилось, отменённые и снятые не считаются предстоящими. */
export const isUpcomingEvent = (event: IActionsEvent, now: Date = new Date()): boolean =>
  event.status === 'published' && !hasEnded(event, now);

/** Правка и отмена — только до начала; заявки можно решать, пока мероприятие не закончилось. */
export const getOrganizerActions = (event: IActionsEvent, now: Date = new Date()): IOrganizerActions => {
  if (event.status === 'cancelled') {
    return {
      canEdit: false,
      canCancel: false,
      canModerateApplications: false,
      statusNotice: event.cancelReason?.trim() || 'Мероприятие отменено, действия недоступны',
    };
  }
  if (event.status !== 'published') {
    return {
      canEdit: false,
      canCancel: false,
      canModerateApplications: false,
      statusNotice: event.moderationReason?.trim() || 'Мероприятие снято модератором, действия недоступны',
    };
  }
  const started = hasStarted(event, now);
  return {
    canEdit: !started,
    canCancel: !started,
    canModerateApplications: !hasEnded(event, now),
    editDisabledReason: started ? EVENT_STARTED_HINT : undefined,
    cancelDisabledReason: started ? EVENT_STARTED_HINT : undefined,
  };
};

/** «записано N из M · заявок K»; без «из M», если мест не ограничено, без «заявок», если их нет. */
export const formatBookedCount = (event: IBookedEvent): string => {
  const limit = event.maxParticipants;
  const booked =
    limit == null ? `записано ${event.participantsCount}` : `записано ${event.participantsCount} из ${limit}`;
  return event.pendingCount > 0 ? `${booked} · заявок ${event.pendingCount}` : booked;
};

/** Предстоящие — по возрастанию начала, прошедшие (включая отменённые и снятые) — по убыванию. */
export const splitUpcomingPast = <T extends IActionsEvent>(
  events: readonly T[],
  now: Date = new Date(),
): { upcoming: T[]; past: T[] } => {
  const start = (event: T) => new Date(event.startsAt).getTime();
  const upcoming = events.filter((event) => isUpcomingEvent(event, now)).sort((a, b) => start(a) - start(b));
  const past = events.filter((event) => !isUpcomingEvent(event, now)).sort((a, b) => start(b) - start(a));
  return { upcoming, past };
};
