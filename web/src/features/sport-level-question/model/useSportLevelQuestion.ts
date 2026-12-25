'use client';

import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getMyProfileQueryOptions } from '@/shared/api/profile/api/getMyProfile';
import { getSportQueryOptions } from '@/shared/api/sports/api/getSport';
import { useQueryClient } from '@tanstack/react-query';
import { canAskLevel, shouldAskLevel, type ISportLevelQuestionEvent } from './shouldAskLevel';
import { useSportLevelQuestionStore } from './store';

/** Профиль, прочитанный за последние полминуты, перед записью не перезапрашиваем. */
const PROFILE_FRESH_MS = 30_000;

/**
 * Вопрос «Ваш уровень в …?» перед первой записью на вид спорта.
 * `beforeJoin` отдаётся блоку записи: он ждёт ответа и записывает, если получил `true`.
 * Пропуск, закрытие окна и ошибка сохранения уровня запись не останавливают.
 * Если роль уже выбрана при записи, окно не спрашивает её повторно.
 * Само окно — `SportLevelQuestionModal`, смонтировано один раз в корневом layout.
 * @param hasSelectedRole Роль уже выбрана на странице мероприятия.
 */
export const useSportLevelQuestion = (event: ISportLevelQuestionEvent, hasSelectedRole = false) => {
  const queryClient = useQueryClient();
  const ask = useSportLevelQuestionStore((store) => store.ask);

  const beforeJoin = async (): Promise<boolean> => {
    try {
      const me = await queryClient.ensureQueryData(getMeQueryOptions());
      if (!canAskLevel(event, me)) {
        return true;
      }

      const profile = await queryClient.fetchQuery(getMyProfileQueryOptions({ staleTime: PROFILE_FRESH_MS }));
      if (!shouldAskLevel(event, profile, me)) {
        return true;
      }

      void queryClient.prefetchQuery(getSportQueryOptions(event.sport.id));
      const savedRoleCodes = profile.interests.find((item) => item.sport.id === event.sport.id)?.roleCodes ?? [];

      return await ask({ sportId: event.sport.id, sportName: event.sport.name, savedRoleCodes, hasSelectedRole });
    } catch {
      return true;
    }
  };

  return { beforeJoin };
};
