import type { IParticipationDto } from './types';

export type IParticipantWelcomeFlags = Partial<Pick<IParticipationDto, 'firstTime' | 'meetRequest'>>;

/** Возвращает отметки записи; в личном профиле формулирует просьбу от первого лица. */
export const getParticipantBadges = (
  { firstTime, meetRequest }: IParticipantWelcomeFlags,
  perspective: 'organizer' | 'participant' = 'organizer',
): string[] => {
  const request = perspective === 'participant' ? 'Прошу встретить' : 'Просит встретить';
  if (firstTime) return [meetRequest ? `Впервые · ${request.toLowerCase()}` : 'Впервые'];
  return meetRequest ? [request] : [];
};
