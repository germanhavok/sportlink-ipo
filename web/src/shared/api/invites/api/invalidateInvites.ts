import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import type { QueryClient } from '@tanstack/react-query';

/** Сбрасывает список ссылок мероприятия и закэшированные превью: счётчик и состояние ссылки изменились. */
export const invalidateInvites = (queryClient: QueryClient, eventId: number) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetEventInvites, eventId] }),
    queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetInvite] }),
  ]);
