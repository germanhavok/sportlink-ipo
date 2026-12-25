import type { IEventDto } from '@/entities/event';
import type { IMe } from '@/shared/api/auth/model/types';
import type { IProfile } from '@/shared/api/profile/model/types';

/** Что нужно знать о мероприятии, чтобы решить, спрашивать ли уровень. */
export interface ISportLevelQuestionEvent {
  sport: Pick<IEventDto['sport'], 'id' | 'name' | 'isAdminDefined'>;
}

/** Кого и по какому виду спорта вообще можно спрашивать — без профиля: он есть только у роли `user`. */
export const canAskLevel = (event: ISportLevelQuestionEvent, me: Pick<IMe, 'role'> | null | undefined): boolean =>
  me?.role === 'user' && event.sport.isAdminDefined === true;

/**
 * Спрашиваем «Ваш уровень в …?» только участника (роль `user`), только по виду спорта из справочника
 * (свои варианты в интересы не попадают) и только пока уровень по этому виду в профиле не указан.
 * Интерес без уровня (вид выбран в знакомстве) — уровень ещё не указан, спрашиваем.
 */
export const shouldAskLevel = (
  event: ISportLevelQuestionEvent,
  profile: Pick<IProfile, 'interests'> | null | undefined,
  me: Pick<IMe, 'role'> | null | undefined,
): boolean => {
  if (!profile || !canAskLevel(event, me)) {
    return false;
  }

  const interest = profile.interests.find((item) => item.sport.id === event.sport.id);

  return !interest?.level;
};
