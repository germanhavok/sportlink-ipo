import {
  EVENT_FORMAT_LABELS,
  type IActivityFormat,
  REGISTRATION_MODE_LABELS,
  SKILL_LEVEL_LABELS,
} from '@/entities/event';
import { pluralRu } from '@/shared/lib/plural';
import { getEffectiveRegistrationMode, hasIndividualLimits, TEAM_FORMATS } from './defaults';
import type { IEventWizardSchemaContext } from './schema';
import { createEventWizardSchema } from './schema';
import type { IEventRoleInput, ILockableEventField, ISkillLevel, ISportTemplateRole } from './types';
import type { IEventWizardValues } from './values';

/** Блоки настроек на «Проверьте» по порядку (01, «Мероприятие»). */
export const EVENT_WIZARD_BLOCKS = ['composition', 'levelAge', 'conditions', 'registration', 'private'] as const;

export type IEventWizardBlock = (typeof EVENT_WIZARD_BLOCKS)[number];

export const EVENT_WIZARD_BLOCK_TITLES: Record<IEventWizardBlock, string> = {
  composition: 'Состав, команды и роли',
  levelAge: 'Уровень и возраст',
  conditions: 'Условия, что взять, призы',
  registration: 'Запись',
  private: 'Только для участников',
};

/** Поля каждого блока — для раскрытия блока с ошибкой и подсветки замков. */
export const EVENT_WIZARD_BLOCK_FIELDS: Record<IEventWizardBlock, readonly (keyof IEventWizardValues)[]> = {
  composition: ['format', 'minParticipants', 'maxParticipants', 'teamCount', 'teamSize', 'roles', 'hostName'],
  levelAge: ['levelMin', 'levelMax', 'beginnerFriendly', 'minAge', 'maxAge'],
  conditions: ['equipment', 'conditions', 'prizes'],
  registration: ['registrationMode', 'applicationQuestion'],
  private: ['privateInfo'],
};

/** Строка сводки блока: «Команды — 2 команды по 7 человек»; `locked` — задано справочником. */
export interface IEventWizardSummaryRow {
  label: string;
  value: string;
  locked?: boolean;
}

/** Блок, к которому относится поле (в т.ч. путь `roles.0.name`); поля шагов с вопросами — `null`. */
export const getBlockForField = (field: string): IEventWizardBlock | null => {
  const [root] = field.split('.');
  return EVENT_WIZARD_BLOCKS.find((block) => EVENT_WIZARD_BLOCK_FIELDS[block].some((name) => name === root)) ?? null;
};

/**
 * Ошибки проверки по блокам: сообщение для каждого блока, где что-то не так. Пустой объект — блоки в порядке.
 * В одном блоке одно сообщение на поле, по порядку проверки схемы.
 */
export const getBlockIssues = (
  values: IEventWizardValues,
  context: IEventWizardSchemaContext,
): Partial<Record<IEventWizardBlock, string[]>> => {
  const result = createEventWizardSchema(context).safeParse(values);
  if (result.success) {
    return {};
  }

  const issues: Partial<Record<IEventWizardBlock, string[]>> = {};
  const seen = new Set<string>();
  for (const issue of result.error.issues) {
    const path = issue.path.map(String).join('.');
    const block = getBlockForField(path);
    if (block === null || seen.has(path)) continue;
    seen.add(path);
    issues[block] = [...(issues[block] ?? []), issue.message];
  }
  return issues;
};

// ---------- Подписи ----------

type IWordForms = readonly [one: string, few: string, many: string];

/** Формы слова: именительный («2 человека») и родительный после «от/до» («до 14 человек»). */
interface IRangeWords {
  nominative: IWordForms;
  genitive: IWordForms;
}

const PEOPLE: IRangeWords = {
  nominative: ['человек', 'человека', 'человек'],
  genitive: ['человека', 'человек', 'человек'],
};
const YEARS: IRangeWords = {
  nominative: ['год', 'года', 'лет'],
  genitive: ['года', 'лет', 'лет'],
};

/** «от 10 до 14 человек», «до 14 человек», «от 16 лет», «2 человека»; без границ — `empty`. */
export const formatRangeRu = (min: number | null, max: number | null, words: IRangeWords, empty: string): string => {
  if (min !== null && max !== null) {
    return min === max
      ? `${max} ${pluralRu(max, words.nominative)}`
      : `от ${min} до ${max} ${pluralRu(max, words.genitive)}`;
  }
  if (max !== null) return `до ${max} ${pluralRu(max, words.genitive)}`;
  if (min !== null) return `от ${min} ${pluralRu(min, words.genitive)}`;
  return empty;
};

/** «Любитель — Опытный», «Новичок», «Любитель и выше»; без границ — «Любой». */
export const formatLevelRangeRu = (levelMin: ISkillLevel | null, levelMax: ISkillLevel | null): string => {
  if (levelMin !== null && levelMax !== null) {
    return levelMin === levelMax
      ? SKILL_LEVEL_LABELS[levelMin]
      : `${SKILL_LEVEL_LABELS[levelMin]} — ${SKILL_LEVEL_LABELS[levelMax]}`;
  }
  if (levelMin !== null) return `${SKILL_LEVEL_LABELS[levelMin]} и выше`;
  if (levelMax !== null) return `До уровня «${SKILL_LEVEL_LABELS[levelMax]}»`;
  return 'Любой';
};

/** «2 команды по 7 человек»; без команд — `null`. */
export const formatTeamsRu = (teamCount: number | null, teamSize: number | null): string | null => {
  if (teamCount === null || teamSize === null) return null;
  return `${teamCount} ${pluralRu(teamCount, ['команда', 'команды', 'команд'])} по ${teamSize} ${pluralRu(teamSize, ['человеку', 'человека', 'человек'])}`;
};

/** «Вратарь ×1 в каждой команде»; без ролей — любая роль. */
export const formatRolesRu = (roles: readonly IEventRoleInput[], perTeam: boolean): string => {
  if (roles.length === 0) return 'Без ролей — подойдёт любой';
  const list = roles.map((role) => `${role.name.trim()} ×${role.capacity}`).join(', ');
  return perTeam ? `${list} в каждой команде` : list;
};

const textOr = (value: string, empty: string): string => (value.trim() === '' ? empty : value.trim());

/**
 * Сводка блока «название — значение» для свёрнутой карточки и шага «Проверьте».
 * Закреплённые справочником значения помечаются `locked`.
 */
export const getBlockSummaryRows = (
  block: IEventWizardBlock,
  { values, lockedFields }: { values: IEventWizardValues; lockedFields: readonly ILockableEventField[] },
): IEventWizardSummaryRow[] => {
  const isLocked = (...fields: ILockableEventField[]) => fields.some((field) => lockedFields.includes(field));
  const hasTeams = TEAM_FORMATS.includes(values.format) && values.teamCount !== null && values.teamSize !== null;

  switch (block) {
    case 'composition': {
      const rows: IEventWizardSummaryRow[] = [
        { label: 'Формат', value: EVENT_FORMAT_LABELS[values.format], locked: isLocked('format') },
      ];
      if (hasIndividualLimits(values.format)) {
        rows.push({
          label: 'Участники',
          value: formatRangeRu(values.minParticipants, values.maxParticipants, PEOPLE, 'Без ограничений'),
        });
      }
      const teams = formatTeamsRu(values.teamCount, values.teamSize);
      if (TEAM_FORMATS.includes(values.format)) {
        rows.push({ label: 'Команды', value: teams ?? 'Без команд', locked: isLocked('teamCount', 'teamSize') });
      }
      rows.push({ label: 'Роли', value: formatRolesRu(values.roles, hasTeams), locked: isLocked('roles') });
      if (values.format === 'coached_session' || values.hostName.trim() !== '') {
        rows.push({ label: 'Ведущий', value: textOr(values.hostName, 'Не указан') });
      }
      return rows;
    }
    case 'levelAge':
      return [
        {
          label: 'Уровень',
          value: formatLevelRangeRu(values.levelMin, values.levelMax),
          locked: isLocked('levelMin', 'levelMax'),
        },
        { label: 'Новичкам', value: values.beginnerFriendly ? 'Подходит' : 'Не рассчитано на новичков' },
        {
          label: 'Возраст',
          value: formatRangeRu(values.minAge, values.maxAge, YEARS, 'Любой'),
          locked: isLocked('minAge', 'maxAge'),
        },
      ];
    case 'conditions':
      return [
        {
          label: 'Что взять с собой',
          value: values.equipment.length > 0 ? values.equipment.join(', ') : 'Ничего особенного',
        },
        { label: 'Условия', value: textOr(values.conditions, 'Не указаны') },
        { label: 'Призы', value: textOr(values.prizes, 'Без призов') },
      ];
    case 'registration': {
      const mode = getEffectiveRegistrationMode(values);
      const rows: IEventWizardSummaryRow[] = [
        { label: 'Как записаться', value: REGISTRATION_MODE_LABELS[mode], locked: isLocked('registrationMode') },
      ];
      if (mode === 'application') {
        rows.push({ label: 'Вопрос к заявке', value: textOr(values.applicationQuestion, 'Без вопроса') });
      }
      return rows;
    }
    case 'private':
      return [{ label: 'Видят подтверждённые', value: textOr(values.privateInfo, 'Ничего не указано') }];
  }
};

// ---------- Роли и «Что взять» ----------

/** Код своей роли: латиница для контракта (`^[a-z0-9_]{1,40}$`), уникальный в мероприятии — `role_1`, `role_2`… */
export const createCustomRoleCode = (roles: readonly Pick<IEventRoleInput, 'code'>[]): string => {
  const codes = new Set(roles.map((role) => role.code));
  let index = 1;
  while (codes.has(`role_${index}`)) index += 1;
  return `role_${index}`;
};

/** Роли шаблона, которых сейчас нет у мероприятия, — их можно вернуть одной кнопкой. */
export const getMissingTemplateRoles = (
  templateRoles: readonly ISportTemplateRole[],
  roles: readonly IEventRoleInput[],
): ISportTemplateRole[] => templateRoles.filter((role) => !roles.some((item) => item.code === role.code));

/** Варианты «Что взять с собой»: предложенное шаблоном и уже выбранное, без повторов, в порядке появления. */
export const getEquipmentOptions = (templateEquipment: readonly string[], equipment: readonly string[]): string[] => {
  const options: string[] = [];
  for (const item of [...templateEquipment, ...equipment]) {
    const trimmed = item.trim();
    if (trimmed !== '' && !options.some((option) => option.toLowerCase() === trimmed.toLowerCase())) {
      options.push(trimmed);
    }
  }
  return options;
};

/** Добавляет свой пункт «Что взять»; повтор без учёта регистра и пустой текст не добавляются. */
export const addEquipmentItem = (equipment: readonly string[], text: string): string[] => {
  const item = text.trim().replace(/\s+/g, ' ');
  if (item === '' || equipment.some((existing) => existing.toLowerCase() === item.toLowerCase())) {
    return [...equipment];
  }
  return [...equipment, item];
};

/** Формат, у которого бывают команды: показываем число и размер команд. */
export const isTeamFormat = (format: IActivityFormat): boolean => TEAM_FORMATS.includes(format);
