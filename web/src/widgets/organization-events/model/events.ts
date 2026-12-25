import type { IListedEvent } from '@/shared/api/events/model/types';
import { pluralRu } from '@/shared/lib/plural';

export const ORGANIZATION_EVENTS_TITLE = 'Мероприятия организации';
export const UPCOMING_EMPTY_TEXT = 'Пока нет запланированных мероприятий';
export const PAST_EMPTY_TEXT = 'Прошедших мероприятий пока нет';
export const PAST_TITLE = 'Прошедшие мероприятия';

/** Склеивает страницы выдачи без повторов: при «Показать ещё» запись могла сдвинуться между страницами. */
export const mergeEventPages = <T extends Pick<IListedEvent, 'id'>>(pages: { items: T[] }[]): T[] => {
  const seen = new Set<number>();
  const merged: T[] = [];
  for (const page of pages) {
    for (const event of page.items) {
      if (seen.has(event.id)) continue;
      seen.add(event.id);
      merged.push(event);
    }
  }
  return merged;
};

/** «Показано 6 из 14» — сколько мероприятий уже на экране. */
export const getShownCountLabel = (shown: number, total: number): string => `Показано ${shown} из ${total}`;

/** «до 21 участника» — после «до» нужен родительный падеж. */
export const getMaxParticipantsLabel = (count: number): string =>
  `до ${count} ${pluralRu(count, ['участника', 'участников', 'участников'])}`;
