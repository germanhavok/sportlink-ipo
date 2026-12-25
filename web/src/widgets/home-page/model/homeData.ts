import { EVENT_FORMAT_LABELS, REGISTRATION_MODE_LABELS, type IEvent } from '@/entities/event';
import { getEventSportName } from '@/entities/sport';
import type { IEventSpecialGroupFields } from '@/shared/api/special-groups';
import type { ISport } from '@/shared/api/sports/model/types';

/** Сколько карточек мероприятий и видов спорта показывает главная. */
export const HOME_EVENTS_LIMIT = 3;
export const HOME_SPORTS_LIMIT = 4;

export interface IHomeEvent extends IEventSpecialGroupFields {
  id: number;
  title: string;
  sportName: string;
  startsAt: string;
  locationType: IEvent['locationType'];
  location: string;
  formatLabel: string;
  registrationLabel: string;
  participantsLabel: string;
}

export interface IHomeSport {
  id: number;
  name: string;
  motif: 'ball' | 'running' | 'chess' | 'badminton' | 'activity';
}

const SPORT_MOTIFS: Record<string, IHomeSport['motif']> = {
  бадминтон: 'badminton',
  бег: 'running',
  шахматы: 'chess',
  волейбол: 'ball',
  футбол: 'ball',
};

/** Подбирает спортивный мотив; неизвестному названию соответствует общая фигура в движении. */
export const getSportMotif = (name: string): IHomeSport['motif'] =>
  SPORT_MOTIFS[name.trim().toLowerCase()] ?? 'activity';

const describeParticipants = (max: number | null) => (max === null ? 'Без лимита участников' : `До ${max} участников`);

/** Готовит подписи анонса главной из общей модели мероприятия. */
export const toHomeEvent = (event: IEvent): IHomeEvent => ({
  specialGroupId: event.specialGroupId,
  specialGroup: event.specialGroup,
  id: event.id,
  title: event.title,
  sportName: getEventSportName(event),
  startsAt: event.startsAt,
  locationType: event.locationType,
  location: event.location,
  formatLabel: EVENT_FORMAT_LABELS[event.format],
  registrationLabel: REGISTRATION_MODE_LABELS[event.registrationMode],
  participantsLabel: describeParticipants(event.maxParticipants),
});

export const toHomeSport = (sport: ISport): IHomeSport => ({
  id: sport.id,
  name: sport.name,
  motif: getSportMotif(sport.name),
});

/** Ограничивает список реальными мероприятиями бэкенда; без ответа возвращает пустой список. */
export const resolveHomeEvents = (items: IEvent[] | undefined): IHomeEvent[] =>
  (items ?? []).slice(0, HOME_EVENTS_LIMIT).map(toHomeEvent);

/**
 * Готовит плитки реальных видов спорта: сначала популярные (`isPopular`), затем остальные
 * в порядке справочника. Без ответа возвращает пустой список.
 */
export const resolveHomeSports = (items: ISport[] | undefined): IHomeSport[] => {
  const sports = items ?? [];
  return [...sports.filter((sport) => sport.isPopular), ...sports.filter((sport) => !sport.isPopular)]
    .slice(0, HOME_SPORTS_LIMIT)
    .map(toHomeSport);
};
