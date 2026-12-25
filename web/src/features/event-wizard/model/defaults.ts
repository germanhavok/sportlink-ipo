import type { IActivityFormat, IRegistrationMode } from '@/entities/event';
import type { ILockableEventField, ISportOption, ISportTemplate } from './types';
import type { IEventWizardDefaultField, IEventWizardDefaults, IEventWizardDraft, IEventWizardValues } from './values';
import { createEventWizardDraft, eventWizardInitialValues } from './values';

/** Все поля, которые админ может закрепить (02, 2.1); неизвестные значения из ответа игнорируются. */
export const LOCKABLE_EVENT_FIELDS: readonly ILockableEventField[] = [
  'format',
  'registrationMode',
  'locationType',
  'minAge',
  'maxAge',
  'levelMin',
  'levelMax',
  'allowLateJoin',
  'teamCount',
  'teamSize',
  'roles',
];

/** Режим записи по формату, если шаблон его не задаёт: занятие с тренером и командное — по заявке. */
export const getRegistrationModeByFormat = (format: IActivityFormat): IRegistrationMode =>
  format === 'coached_session' || format === 'team' ? 'application' : 'free';

/** Режим записи, который увидит участник: выбранный организатором или шаблоном, иначе — по формату. */
export const getEffectiveRegistrationMode = (
  values: Pick<IEventWizardValues, 'format' | 'registrationMode'>,
): IRegistrationMode => values.registrationMode ?? getRegistrationModeByFormat(values.format);

/**
 * Мягкие значения для своего варианта вида спорта (01, «Свой вариант»): общий сбор, свободная запись,
 * любой уровень, подходит новичкам, без лимита, ролей и команд, офлайн, без позднего входа. Закреплённых нет.
 */
export const SOFT_DEFAULTS: IEventWizardDefaults = {
  format: 'open_group',
  registrationMode: 'free',
  locationType: 'offline',
  allowLateJoin: false,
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
  durationMinutes: null,
  conditions: '',
  equipment: [],
};

/** Форматы, у которых есть команды (`teamCount` × `teamSize`). */
export const TEAM_FORMATS: readonly IActivityFormat[] = ['player_game', 'team'];

/** Формат собирается из команд, а не из отдельных людей: лимиты участников не задаются (правило бэкенда). */
export const hasIndividualLimits = (format: IActivityFormat): boolean => format !== 'team';

/**
 * Шаблон официального вида спорта → значения мастера. Режим записи `null` остаётся «по формату»;
 * `null` в логических полях и типе места — значения по умолчанию сервера (подходит новичкам, без позднего
 * входа, офлайн). У командного формата лимиты участников не подставляются: сервер их запрещает.
 */
export const templateToDefaults = (
  defaultFormat: ISportOption['defaultFormat'],
  template: ISportTemplate,
): IEventWizardDefaults => {
  const individualLimits = hasIndividualLimits(defaultFormat);
  return {
    format: defaultFormat,
    registrationMode: template.registrationMode,
    locationType: template.locationType ?? 'offline',
    allowLateJoin: template.allowLateJoin ?? false,
    minParticipants: individualLimits ? template.minParticipants : null,
    maxParticipants: individualLimits ? template.maxParticipants : null,
    teamCount: TEAM_FORMATS.includes(defaultFormat) ? template.teamCount : null,
    teamSize: TEAM_FORMATS.includes(defaultFormat) ? template.teamSize : null,
    roles: template.roles.map(({ code, name, defaultCount }) => ({ code, name, capacity: defaultCount })),
    levelMin: template.levelMin,
    levelMax: template.levelMax,
    beginnerFriendly: template.beginnerFriendly ?? true,
    minAge: template.minAge,
    maxAge: template.maxAge,
    durationMinutes: template.durationMinutes,
    conditions: template.conditions ?? '',
    equipment: [...template.equipment],
  };
};

const DEFAULT_FIELDS = Object.keys(SOFT_DEFAULTS) as IEventWizardDefaultField[];

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Структурное сравнение значений формы (примитивы, массивы, простые объекты). */
export const isSameValue = (left: unknown, right: unknown): boolean => {
  if (Object.is(left, right)) return true;
  if (Array.isArray(left) && Array.isArray(right)) {
    return left.length === right.length && left.every((item, index) => isSameValue(item, right[index]));
  }
  if (isPlainObject(left) && isPlainObject(right)) {
    const keys = Object.keys(left);
    return (
      keys.length === Object.keys(right).length &&
      keys.every((key) => Object.hasOwn(right, key) && isSameValue(left[key], right[key]))
    );
  }
  return false;
};

/** Пустое значение поля: `null`, строка из пробелов, пустой список. */
export const isEmptyValue = (value: unknown): boolean =>
  value === null ||
  value === undefined ||
  (typeof value === 'string' && value.trim() === '') ||
  (Array.isArray(value) && value.length === 0);

/**
 * Поле не заполнено организатором: пустое либо совпадает с тем, что подставили до этого
 * (предыдущий шаблон или начальные значения формы). Такое поле можно заменить новым значением.
 */
const isNotFilledByUser = (draft: IEventWizardDraft, field: IEventWizardDefaultField): boolean => {
  const value = draft.values[field];
  const baseline = draft.defaults ? draft.defaults[field] : eventWizardInitialValues[field];
  return isEmptyValue(value) || isSameValue(value, baseline);
};

const applyDefaults = (
  draft: IEventWizardDraft,
  defaults: IEventWizardDefaults,
  lockedFields: ILockableEventField[],
  source: NonNullable<IEventWizardDraft['source']>,
  selection: Pick<IEventWizardValues, 'sportId' | 'customSportName'>,
): IEventWizardDraft => {
  const locked = new Set(lockedFields);
  const values: IEventWizardValues = { ...draft.values, ...selection };

  for (const field of DEFAULT_FIELDS) {
    if (locked.has(field as ILockableEventField) || isNotFilledByUser(draft, field)) {
      Object.assign(values, { [field]: defaults[field] });
    }
  }

  return { values, source, defaults, lockedFields: [...locked] };
};

/**
 * Подставляет значения выбранного вида спорта: заполняет только то, что организатор не вводил сам.
 * Официальный вид — шаблон, закреплённые справочником поля (`template.lockedFields`) — всегда из шаблона,
 * с пометкой в `lockedFields`. Существующий свой вариант (`isAdminDefined: false`) — мягкие значения без замков.
 * Значения прежнего вида спорта, которые организатор не менял, заменяются новыми.
 */
export const applyTemplate = (draft: IEventWizardDraft, sport: ISportOption): IEventWizardDraft => {
  const source = {
    kind: 'sport',
    sportId: sport.id,
    sportName: sport.name,
    isAdminDefined: sport.isAdminDefined,
  } as const;
  const selection = { sportId: sport.id, customSportName: '' };

  if (!sport.isAdminDefined || sport.template === null) {
    return applyDefaults(draft, SOFT_DEFAULTS, [], source, selection);
  }

  const { template } = sport;
  const lockedFields = LOCKABLE_EVENT_FIELDS.filter((field) => template.lockedFields.includes(field));
  return applyDefaults(draft, templateToDefaults(sport.defaultFormat, template), lockedFields, source, selection);
};

/** Новое название своего варианта: мягкие значения без закреплённых полей; введённое организатором сохраняется. */
export const applySoftDefaults = (draft: IEventWizardDraft, customSportName: string): IEventWizardDraft =>
  applyDefaults(draft, SOFT_DEFAULTS, [], { kind: 'custom' }, { sportId: null, customSportName });

/**
 * Черновик мастера по выбранному виду спорта: официальный — значения шаблона и закреплённые поля,
 * существующий свой вариант (`isAdminDefined: false`) или новое название (строка) — мягкие значения без замков.
 * `values` — уже введённое организатором, оно сохраняется (кроме закреплённых полей).
 */
export const buildEventDraftFromTemplate = (
  selection: ISportOption | string,
  values: Partial<IEventWizardValues> = {},
): IEventWizardDraft => {
  const draft = createEventWizardDraft(values);
  return typeof selection === 'string' ? applySoftDefaults(draft, selection) : applyTemplate(draft, selection);
};

/**
 * Смена формата в блоке «Состав»: убирает то, что новый формат не допускает. Команды — только у игры
 * с составом и командного формата; у командного — нет лимитов участников. Возвращает изменённые поля.
 */
export const getFormatChangePatch = (
  values: Pick<IEventWizardValues, 'minParticipants' | 'maxParticipants' | 'teamCount' | 'teamSize'>,
  format: IActivityFormat,
): Partial<IEventWizardValues> => {
  const patch: Partial<IEventWizardValues> = {};
  if (!TEAM_FORMATS.includes(format) && (values.teamCount !== null || values.teamSize !== null)) {
    Object.assign(patch, { teamCount: null, teamSize: null });
  }
  if (!hasIndividualLimits(format) && (values.minParticipants !== null || values.maxParticipants !== null)) {
    Object.assign(patch, { minParticipants: null, maxParticipants: null });
  }
  return patch;
};

/** Поле задано справочником — в мастере показывается с замком, в запрос не уходит. */
export const isFieldLocked = (draft: Pick<IEventWizardDraft, 'lockedFields'>, field: string): boolean =>
  draft.lockedFields.some((locked) => locked === field);
