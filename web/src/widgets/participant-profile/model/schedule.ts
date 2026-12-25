import { PARTICIPATION_STATUS_LABELS } from '@/entities/event';
import { getOwnEvents } from '@/shared/api/myEvents';
import { getMyParticipations } from '@/shared/api/participations/api/getMyParticipations';
import type { components } from '@/shared/api/schema/auth-service';
import { getMyEventRoute, getPublicEventRoute } from '@/shared/lib/constants/routesEnum';

export type IProfileScheduleMode = 'participating' | 'organizing';

export interface IProfileScheduleItem {
  id: number;
  title: string;
  startsAt: string;
  location: string;
  locationType: components['schemas']['LocationType'];
  href: string;
  statusLabel: string;
}

const PAGE_LIMIT = 100;
const ACTIVE_PARTICIPATION_STATUSES = new Set<components['schemas']['ParticipationStatus']>([
  'confirmed',
  'pending',
  'waitlisted',
]);

type IEvent = components['schemas']['EventDto'];

const toScheduleItem = (event: IEvent, href: string, statusLabel: string): IProfileScheduleItem => ({
  id: event.id,
  title: event.title,
  startsAt: event.startsAt,
  location:
    event.locationType === 'online'
      ? event.onlinePlatform?.trim()
        ? `Онлайн · ${event.onlinePlatform.trim()}`
        : 'Онлайн'
      : event.location,
  locationType: event.locationType,
  href,
  statusLabel,
});

/**
 * Загружает весь предстоящий период перед фильтрацией и сортировкой по дате.
 * Участия API сортирует по ID, а свои события возвращает вместе с неопубликованными:
 * чтение всех страниц не даёт пропустить ближайшую встречу или показать ложный пустой список.
 * Период включает ещё не завершённые встречи по правилам серверного scope upcoming.
 */
export const getProfileSchedule = async (
  mode: IProfileScheduleMode,
  signal?: AbortSignal,
): Promise<IProfileScheduleItem[]> => {
  const items: IProfileScheduleItem[] = [];
  let page = 1;
  let hasNextPage = true;

  while (hasNextPage) {
    signal?.throwIfAborted();
    if (mode === 'participating') {
      const result = await getMyParticipations({ scope: 'upcoming', page, limit: PAGE_LIMIT }, signal);
      for (const participation of result.items) {
        if (ACTIVE_PARTICIPATION_STATUSES.has(participation.status) && participation.event.status === 'published') {
          items.push(
            toScheduleItem(
              participation.event,
              getPublicEventRoute(participation.event.id),
              PARTICIPATION_STATUS_LABELS[participation.status],
            ),
          );
        }
      }
      hasNextPage = result.items.length > 0 && result.page * result.limit < result.total;
    } else {
      const result = await getOwnEvents({ scope: 'upcoming', sort: 'startsAt', page, limit: PAGE_LIMIT }, signal);
      for (const event of result.items) {
        if (event.status === 'published') {
          items.push(toScheduleItem(event, getMyEventRoute(event.id), 'Вы организуете'));
        }
      }
      hasNextPage = result.items.length > 0 && result.page * result.limit < result.total;
    }
    page += 1;
  }

  return items.sort(
    (first, second) => Date.parse(first.startsAt) - Date.parse(second.startsAt) || first.id - second.id,
  );
};
