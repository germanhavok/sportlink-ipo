import type { ICreateEvent, IEvent } from '@/entities/event';
import type { IUpdateEvent } from '@/shared/api/myEvents';
import { getEventInputTimeZone } from '@/shared/lib/zoned-input';
import type { IEventEditorFormValues } from './transforms';
import { toIsoDateTime, toOptionalInteger } from './transforms';

const toOptionalText = (value: string): string | null => {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

/**
 * Значения формы → тело `CreateEventDto`. Все необязательные поля отправляются явно (`null` для
 * пустых), потому что создание принимает полный черновик; даты переводятся в ISO из выбранного пояса,
 * цена — в минорные единицы, валюта — в верхний регистр.
 */
export const toCreateEventRequest = (values: IEventEditorFormValues, timeZone?: string): ICreateEvent => {
  const format = (['open_group', 'player_game', 'head_to_head', 'coached_session', 'team'] as const).find(
    (item) => item === values.format,
  );
  const registrationMode = (['free', 'application'] as const).find((item) => item === values.registrationMode);
  const startsAt = toIsoDateTime(values.startsAt, timeZone);
  const endsAt = toIsoDateTime(values.endsAt, timeZone);
  if (!format || !registrationMode || !startsAt) throw new Error('Проверьте формат, режим записи и время начала');
  if (values.endsAt && !endsAt) throw new Error('Проверьте время окончания');
  return {
    specialGroupId: toOptionalInteger(values.specialGroupId),
    sportId: Number(values.sportId),
    title: values.title.trim(),
    description: values.description.trim(),
    format,
    registrationMode,
    startsAt,
    endsAt,
    location: values.location.trim(),
    conditions: toOptionalText(values.conditions) ?? '',
    minParticipants: toOptionalInteger(values.minParticipants),
    maxParticipants: toOptionalInteger(values.maxParticipants),
    skillLevel: toOptionalText(values.skillLevel),
    hostName: toOptionalText(values.hostName),
    minAge: toOptionalInteger(values.minAge),
    maxAge: toOptionalInteger(values.maxAge),
  };
};

/**
 * Значения формы → тело `UpdateEventDto`. Отправляются только изменённые относительно исходной
 * карточки поля — так правка не затирает данные, которые пользователь в форме не видит, и меньше
 * шансов столкнуться с устаревшими значениями.
 */
export const toUpdateEventRequest = (event: IEvent, values: IEventEditorFormValues): IUpdateEvent => {
  const next = toCreateEventRequest(values, getEventInputTimeZone(event.locationType));
  const input: IUpdateEvent = {};
  if ((next.specialGroupId ?? null) !== (event.specialGroupId ?? null)) input.specialGroupId = next.specialGroupId;

  if (next.sportId !== event.sportId) {
    input.sportId = next.sportId;
  }
  if (next.title !== event.title) {
    input.title = next.title;
  }
  if (next.description !== event.description) {
    input.description = next.description;
  }
  if (next.format !== undefined && next.format !== event.format) {
    input.format = next.format;
  }
  if (next.registrationMode !== event.registrationMode) {
    input.registrationMode = next.registrationMode;
  }
  if (next.startsAt !== new Date(event.startsAt).toISOString()) {
    input.startsAt = next.startsAt;
  }
  if ((next.endsAt ?? null) !== (event.endsAt ? new Date(event.endsAt).toISOString() : null)) {
    input.endsAt = next.endsAt;
  }
  if (next.location !== event.location) {
    input.location = next.location;
  }
  if (next.conditions !== (event.conditions ?? '')) {
    input.conditions = next.conditions;
  }
  if ((next.minParticipants ?? null) !== event.minParticipants) {
    input.minParticipants = next.minParticipants;
  }
  if ((next.maxParticipants ?? null) !== event.maxParticipants) {
    input.maxParticipants = next.maxParticipants;
  }
  if ((next.skillLevel ?? null) !== event.skillLevel) {
    input.skillLevel = next.skillLevel;
  }
  if ((next.hostName ?? null) !== event.hostName) {
    input.hostName = next.hostName;
  }
  if ((next.minAge ?? null) !== event.minAge) {
    input.minAge = next.minAge;
  }
  if ((next.maxAge ?? null) !== event.maxAge) {
    input.maxAge = next.maxAge;
  }

  return input;
};
