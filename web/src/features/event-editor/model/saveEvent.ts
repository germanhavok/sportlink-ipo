import type { IEvent } from '@/entities/event';
import { updateEvent } from '@/shared/api/myEvents';
import { toUpdateEventRequest } from './mappers';
import type { IEventEditorFormValues } from './transforms';

export interface ISaveEventInput {
  event: IEvent;
  values: IEventEditorFormValues;
  onSaved: (event: IEvent) => void;
}

/**
 * Сохраняет правки опубликованного мероприятия с проверкой версии. Отдельной публикации нет:
 * мероприятие публикуется при создании, а отменённое или снятое модератором повторно не публикуется.
 */
export const saveEvent = async ({ event, values, onSaved }: ISaveEventInput): Promise<IEvent> => {
  const patch = toUpdateEventRequest(event, values);
  const saved = Object.keys(patch).length ? await updateEvent(event.id, event.version, patch) : event;
  onSaved(saved);
  return saved;
};
