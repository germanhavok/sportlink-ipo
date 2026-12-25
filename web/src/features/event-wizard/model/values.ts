import type { IActivityFormat, IRegistrationMode } from '@/entities/event';
import type { IEventRoleInput, ILocationType, ILockableEventField, ISkillLevel } from './types';

/**
 * Значения формы мастера «Создать встречу». Числа и выборы хранятся типизированно (кнопки, чипы,
 * степперы), незаполненное — `null` или пустая строка. Даты — ISO-строки с часовым поясом.
 */
export interface IEventWizardValues {
  /** «Что»: вид спорта по id — официальный или существующий свой вариант… */
  specialGroupId: number | null;
  sportId: number | null;
  /** …или новое название своего варианта (ровно одно из двух). */
  customSportName: string;
  /** «Когда». */
  startsAt: string;
  durationMinutes: number | null;
  /** Явное окончание; если пусто — считается от `durationMinutes`. */
  endsAt: string;
  allowLateJoin: boolean;
  /** «Где». */
  locationType: ILocationType;
  location: string;
  latitude: number | null;
  longitude: number | null;
  /** Ссылка для участников; площадка для публичной карточки берётся из неё. */
  onlineLink: string;
  /** «Описание». */
  title: string;
  description: string;
  /** Блоки настроек на «Проверьте». */
  format: IActivityFormat;
  /** `null` — режим записи определяется форматом. */
  registrationMode: IRegistrationMode | null;
  minParticipants: number | null;
  maxParticipants: number | null;
  teamCount: number | null;
  teamSize: number | null;
  /** Роли с числом мест (на команду, если команды есть). */
  roles: IEventRoleInput[];
  levelMin: ISkillLevel | null;
  levelMax: ISkillLevel | null;
  beginnerFriendly: boolean;
  minAge: number | null;
  maxAge: number | null;
  hostName: string;
  conditions: string;
  equipment: string[];
  prizes: string;
  applicationQuestion: string;
  privateInfo: string;
}

/** Поля, которые подставляются из шаблона вида спорта или мягких значений своего варианта. */
export type IEventWizardDefaultField =
  | ILockableEventField
  | 'minParticipants'
  | 'maxParticipants'
  | 'durationMinutes'
  | 'conditions'
  | 'equipment'
  | 'beginnerFriendly';

/** Полный набор подставляемых значений: при смене вида спорта заменяется целиком. */
export type IEventWizardDefaults = Pick<IEventWizardValues, IEventWizardDefaultField>;

/** Откуда взяты значения по умолчанию. */
export type IEventWizardSource =
  { kind: 'sport'; sportId: number; sportName: string; isAdminDefined: boolean } | { kind: 'custom' };

/**
 * Состояние мастера: значения формы + что подставлено и что закреплено справочником.
 * `defaults` нужен, чтобы при смене вида спорта отличать подставленное от введённого организатором.
 */
export interface IEventWizardDraft {
  values: IEventWizardValues;
  /** `null` — вид спорта ещё не выбран, ничего не подставлено. */
  source: IEventWizardSource | null;
  defaults: IEventWizardDefaults | null;
  lockedFields: ILockableEventField[];
}

export const eventWizardInitialValues: IEventWizardValues = {
  specialGroupId: null,
  sportId: null,
  customSportName: '',
  startsAt: '',
  durationMinutes: null,
  endsAt: '',
  allowLateJoin: false,
  locationType: 'offline',
  location: '',
  latitude: null,
  longitude: null,
  onlineLink: '',
  title: '',
  description: '',
  format: 'open_group',
  registrationMode: null,
  minParticipants: null,
  maxParticipants: null,
  teamCount: null,
  teamSize: null,
  roles: [],
  levelMin: null,
  levelMax: null,
  beginnerFriendly: true,
  minAge: null,
  maxAge: null,
  hostName: '',
  conditions: '',
  equipment: [],
  prizes: '',
  applicationQuestion: '',
  privateInfo: '',
};

export const createEventWizardDraft = (values: Partial<IEventWizardValues> = {}): IEventWizardDraft => ({
  values: { ...eventWizardInitialValues, ...values },
  source: null,
  defaults: null,
  lockedFields: [],
});
