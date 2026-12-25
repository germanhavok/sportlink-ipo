import type { IStatusView } from '@/entities/event';
import { getEventStatusView, getParticipationStatusView } from '@/entities/event';
import { getEventSportName } from '@/entities/sport';
import type { IMyParticipation } from '@/shared/api/participations/model/types';
import type { IEventSpecialGroupFields } from '@/shared/api/special-groups';

export interface IMyParticipationCard
  extends Pick<IMyParticipation, 'firstTime' | 'meetRequest' | 'rating'>, IEventSpecialGroupFields {
  participationId: number;
  eventId: number;
  title: string;
  sportName: string;
  locationType: IMyParticipation['event']['locationType'];
  startsAt: string;
  endsAt: string | null;
  placeText: string;
  /** Статус записи; для отклонения и исключения текст уже содержит причину. */
  participationStatus: IStatusView;
  /** Плашка снятого или отменённого мероприятия; `null` для опубликованного. */
  eventBanner: IStatusView | null;
  /** Публичная страница отдаёт 404 для снятого и удалённого мероприятия, поэтому ссылка неактивна. */
  isEventLinkActive: boolean;
  isPast: boolean;
  /** «Понравилось?» спрашиваем только у подтверждённых участников прошедшего опубликованного мероприятия. */
  canRate: boolean;
}

const getPlaceText = ({ event }: IMyParticipation): string => {
  if (event.locationType !== 'online') return event.location;
  const platform = event.onlinePlatform?.trim();
  return platform ? `Онлайн · ${platform}` : 'Онлайн';
};

/** Собирает данные карточки «Моих записей»; подписи берёт из общих представлений статусов. */
export const getMyParticipationCard = (item: IMyParticipation, now: Date = new Date()): IMyParticipationCard => {
  const { event } = item;
  const isPast = new Date(event.endsAt ?? event.startsAt).getTime() <= now.getTime();
  return {
    specialGroup: event.specialGroup,
    specialGroupId: event.specialGroupId,
    participationId: item.id,
    rating: item.rating,
    firstTime: item.firstTime,
    meetRequest: item.meetRequest,
    eventId: item.eventId,
    title: event.title,
    sportName: getEventSportName(event),
    locationType: event.locationType,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    placeText: getPlaceText(item),
    participationStatus: getParticipationStatusView(item),
    eventBanner: event.status === 'published' ? null : getEventStatusView(event, now),
    isEventLinkActive: event.status === 'published' || event.status === 'cancelled',
    isPast,
    canRate: isPast && item.status === 'confirmed' && event.status === 'published',
  };
};
