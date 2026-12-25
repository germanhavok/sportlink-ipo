import { getEventRoute } from '@/shared/lib/constants/routesEnum';
import type { components } from '../../schema/auth-service';

export type ICreatedEvent = components['schemas']['EventDto'];

/** Адрес карточки сразу после публикации. */
export const getPublishedEventPath = (event: Pick<ICreatedEvent, 'id'>): string =>
  `${getEventRoute(event.id)}?published=1`;
