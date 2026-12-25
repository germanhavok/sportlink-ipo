import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import type { QueryClient } from '@tanstack/react-query';
import { eventKeys } from '../../myEvents';

/**
 * Сбрасывает всё, что показывает мероприятие после действия организатора: свои списки и карточку,
 * состав и заявки, публичную карточку с именами участников и публичные выдачи.
 */
export const invalidateOrganizerEvent = (queryClient: QueryClient, eventId: number) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: eventKeys.all }),
    queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetEventParticipations, eventId] }),
    queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetEventParticipants, eventId] }),
    queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetPublicEvent, eventId] }),
    queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetPublicEvents] }),
    queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetEventsForPeriod] }),
  ]);
