import type { IProfile, IWeeklyTimeRange } from '@/shared/api/profile/model/types';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { useQueryClient } from '@tanstack/react-query';
import type { IProfileQuestion } from './nextQuestion';
import { buildInterestUpdate, buildRadiusUpdate, buildTimesUpdate, parseSportIds } from './requests';
import { useProfileMutations } from './useProfileMutations';

/** Ответ на один вопрос профиля в тех же значениях, что у полей знакомства. */
export interface IProfileQuestionAnswer {
  sportIds: string[];
  timePresets: string[];
  preferredTimeRanges?: IWeeklyTimeRange[];
  radiusKm: string;
  level: string | null;
}

/**
 * Сохраняет ответ на один вопрос профиля. После ответа меняются `completeness` и подборка,
 * поэтому сбрасываются и профиль, и рекомендации.
 */
export const useAnswerProfileQuestion = () => {
  const queryClient = useQueryClient();
  const { saveSports, saveInterest, updateProfile } = useProfileMutations();

  const save = (question: IProfileQuestion, profile: IProfile, answer: IProfileQuestionAnswer): Promise<unknown> => {
    switch (question.step) {
      case 'sports':
        return saveSports(
          profile.interests.map((interest) => interest.sport.id),
          parseSportIds(answer.sportIds),
        );
      case 'times':
        return updateProfile(
          answer.preferredTimeRanges
            ? { preferredTimeRanges: answer.preferredTimeRanges }
            : buildTimesUpdate(profile.preferredTimeRanges, answer.timePresets),
        );
      case 'radius':
        return updateProfile(buildRadiusUpdate(answer.radiusKm));
      case 'level': {
        // Роли здесь не спрашиваем — сохранённые уходят как были.
        const savedRoleCodes =
          profile.interests.find((interest) => interest.sport.id === question.sportId)?.roleCodes ?? [];
        return saveInterest(question.sportId, buildInterestUpdate(answer.level, [], savedRoleCodes, []));
      }
    }
  };

  return async (question: IProfileQuestion, profile: IProfile, answer: IProfileQuestionAnswer) => {
    try {
      await save(question, profile, answer);
    } finally {
      // Часть изменений могла сохраниться и при ошибке — перечитываем в любом случае.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetMyProfile] }),
        queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetRecommendedEvents] }),
      ]);
    }
  };
};
