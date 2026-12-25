import type { IMe } from '@/shared/api/auth/model/types';
import type { IProfile, IWeeklyTimeRange } from '@/shared/api/profile/model/types';
import {
  createFirstVisitDraft,
  getDraftTimeRanges,
  QUIZ_STEPS,
  type IFirstVisitDraft,
  type IQuizLevel,
  type IQuizStep,
} from './draft';

/**
 * Что показывает панель квиза на главной:
 * - `guest` — приглашение и квиз без входа;
 * - `profile-loading` — участник вошёл, профиль ещё загружается;
 * - `fill-profile` — у участника неполный профиль: приглашение и вопросы только о недостающем;
 * - `for-you` — профиль заполнен: превью «Для вас» вместо квиза;
 * - `organization` / `admin` — квиза нет, только переход к своим делам.
 */
export type IQuizPanelView = 'guest' | 'profile-loading' | 'fill-profile' | 'for-you' | 'organization' | 'admin';

type IQuizProfile = Pick<
  IProfile,
  'onboardingCompleted' | 'missingSteps' | 'interests' | 'preferredTimeRanges' | 'searchRadiusKm'
>;

/** Профиль заполнен: квиз пройден, у каждого интереса есть уровень, есть удобное время и радиус. */
export const isQuizProfileComplete = (profile: IQuizProfile): boolean =>
  profile.onboardingCompleted &&
  profile.missingSteps.length === 0 &&
  profile.interests.length > 0 &&
  profile.interests.every((interest) => interest.level !== null) &&
  profile.preferredTimeRanges.length > 0 &&
  Number.isFinite(profile.searchRadiusKm) &&
  profile.searchRadiusKm > 0;

/** Выбирает состояние панели по аккаунту (`null` — гость) и профилю участника (`undefined` — ещё грузится). */
export const resolveQuizPanelView = (me: Pick<IMe, 'role'> | null, profile?: IQuizProfile | null): IQuizPanelView => {
  if (me === null) return 'guest';
  if (me.role === 'organization') return 'organization';
  if (me.role === 'admin') return 'admin';
  if (!profile) return 'profile-loading';
  return isQuizProfileComplete(profile) ? 'for-you' : 'fill-profile';
};

/** Приветствие панели: имя участника, если оно известно. */
export const getQuizGreeting = (me: Pick<IMe, 'role' | 'name'> | null): string => {
  if (me?.role === 'organization') return 'Дела организации';
  const firstName = me?.role === 'user' ? me.name.trim().split(/\s+/)[0] : '';
  return firstName ? `Здравствуйте, ${firstName}!` : 'Здравствуйте!';
};

/**
 * Вопросы для участника с неполным профилем — только о недостающем. Новые интересы приходят без уровня,
 * поэтому вместе с вопросом о спорте задаётся и вопрос об уровне. Если сервер не назвал пробелов, задаём все вопросы.
 */
export const getProfileQuizSteps = (profile: Pick<IProfile, 'missingSteps'>): IQuizStep[] => {
  const missing = new Set<IQuizStep>(profile.missingSteps);
  const steps = QUIZ_STEPS.filter((step) => missing.has(step) || (step === 'level' && missing.has('sports')));
  return steps.length > 0 ? steps : [...QUIZ_STEPS];
};

/**
 * Черновик вопросов о недостающем. Если вопрос о спорте пропущен, а уровень нужен, в ответ сразу попадают
 * интересы профиля без уровня — именно для них участник выбирает уровень.
 */
export const createProfileQuizDraft = (
  userId: number,
  profile: Pick<IProfile, 'interests'>,
  steps: readonly IQuizStep[],
): IFirstVisitDraft => ({
  ...createFirstVisitDraft(userId),
  sportIds: steps.includes('sports')
    ? []
    : profile.interests.filter((interest) => interest.level === null).map((interest) => interest.sport.id),
});

export interface IQuizMatchingAnswers {
  sportIds: number[];
  levels: Record<number, IQuizLevel>;
  preferredTimeRanges: IWeeklyTimeRange[];
  radiusKm: number | null;
}

/** Ответы для подбора по черновику гостя или повторного прохождения: все четыре вопроса заданы. */
export const getDraftMatchingAnswers = (draft: IFirstVisitDraft): IQuizMatchingAnswers => ({
  sportIds: draft.sportIds,
  levels: draft.levels,
  preferredTimeRanges: getDraftTimeRanges(draft),
  radiusKm: draft.radiusKm,
});

/**
 * Ответы для подбора после вопросов о недостающем: заданные вопросы берутся из текущих ответов,
 * пропущенные — из профиля, где они уже заполнены.
 */
export const getProfileMatchingAnswers = (
  profile: IQuizProfile,
  draft: IFirstVisitDraft,
  steps: readonly IQuizStep[],
): IQuizMatchingAnswers => {
  const profileLevels = Object.fromEntries(
    profile.interests.flatMap((interest) => (interest.level ? [[interest.sport.id, interest.level]] : [])),
  ) as Record<number, IQuizLevel>;
  return {
    sportIds: steps.includes('sports') ? draft.sportIds : profile.interests.map((interest) => interest.sport.id),
    levels: { ...profileLevels, ...draft.levels },
    preferredTimeRanges: steps.includes('times') ? getDraftTimeRanges(draft) : profile.preferredTimeRanges,
    radiusKm: steps.includes('radius') ? draft.radiusKm : profile.searchRadiusKm,
  };
};
