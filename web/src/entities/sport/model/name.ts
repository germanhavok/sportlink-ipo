import type { components } from '@/shared/api/schema/auth-service';

export const CUSTOM_SPORT_MARK = 'свой вариант';

type ISportRef = Pick<components['schemas']['EventSportDto'], 'name' | 'isAdminDefined'>;

/** Свой вариант пользователя или организации. */
export const isCustomSport = (sport: Pick<ISportRef, 'isAdminDefined'>): boolean => sport.isAdminDefined === false;

/** Подписывает официальный вид спорта или свой вариант. */
const getSportLabel = (sport: ISportRef): string =>
  isCustomSport(sport) ? `${sport.name} (${CUSTOM_SPORT_MARK})` : sport.name;

/** Подписывает вид спорта мероприятия. */
export const getEventSportName = (event: { sport: ISportRef }): string => getSportLabel(event.sport);
