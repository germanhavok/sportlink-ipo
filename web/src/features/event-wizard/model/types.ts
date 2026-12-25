import type { components } from '@/shared/api/schema/auth-service';

/** Уровень участников из `SkillLevel`. */
export type ISkillLevel = components['schemas']['SkillLevel'];

/** Офлайн или онлайн из `LocationType`. */
export type ILocationType = components['schemas']['LocationType'];

/** Поле, которое справочник может закрепить (`SportTemplateField`). */
export type ILockableEventField = components['schemas']['SportTemplateField'];

/**
 * Шаблон вида спорта (`SportTemplateDto`).
 * `locationType`, `allowLateJoin` и `beginnerFriendly` в живом API бывают `null` — мастер подставляет мягкие значения.
 */
export type ISportTemplate = components['schemas']['SportTemplateDto'];

/** Роль шаблона вида спорта (`SportRoleDto`): код, название и число мест по умолчанию. */
export type ISportTemplateRole = components['schemas']['SportRoleDto'];

/** Тело `POST /events` (`CreateEventDto`). Роли — `SportRoleDto`, поле числа мест называется `defaultCount`. */
export type ICreateEventRequest = components['schemas']['CreateEventDto'] & { specialGroupId?: number | null };

/**
 * Вид спорта внутри мастера. У официального вида есть шаблон.
 * Уже указанный свой вариант приходит без шаблона: `template` тогда `null`.
 */
export interface ISportOption {
  id: number;
  name: string;
  isAdminDefined: boolean;
  defaultFormat: components['schemas']['ActivityFormat'];
  template: ISportTemplate | null;
}

/**
 * Роль в форме мастера. В запрос уходит как `SportRoleDto`: `capacity` становится `defaultCount`.
 * Слоты мероприятия (`EventRoleSlotDto.capacity`) появляются уже в ответе, не в теле создания.
 */
export interface IEventRoleInput {
  code: string;
  name: string;
  capacity: number;
}
