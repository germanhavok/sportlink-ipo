import type { IActivityFormat } from '@/entities/event';
import type { IActivityFormatMeta } from '@/shared/api/myEvents';
import { array, boolean, custom, number, object, RefinementCtx, string, enum as zodEnum, type ZodType } from 'zod';
import { getEffectiveRegistrationMode, TEAM_FORMATS } from './defaults';
import { EVENT_WIZARD_LIMITS as L } from './limits';
import { composeOnlinePrivateInfo, parseOnlineLink } from './onlineLink';
import { parseIsoDateTime } from './time';
import type { ISkillLevel } from './types';
import type { IEventWizardValues } from './values';

/** Контекст проверки: «сейчас» (для «начало в будущем») и справочник форматов `GET /activity-formats`. */
export interface IEventWizardSchemaContext {
  now?: () => Date;
  formats: IActivityFormatMeta[];
}

const SKILL_LEVELS = ['beginner', 'intermediate', 'advanced'] as const satisfies readonly ISkillLevel[];

/** Все форматы; `Record` заставляет обновить список, если в контракте появится новый формат. */
const ACTIVITY_FORMATS = Object.keys({
  open_group: true,
  player_game: true,
  head_to_head: true,
  coached_session: true,
  team: true,
} satisfies Record<IActivityFormat, true>) as IActivityFormat[];

/** Нормализация названия своего варианта, как на бэкенде: trim и схлопывание пробелов. */
export const cleanCustomSportName = (name: string): string => name.trim().replace(/\s+/g, ' ');

const optionalInteger = (label: string, min: number, max: number) =>
  number({ message: `${label} — число` })
    .int({ message: `${label} — целое число` })
    .min(min, { message: `${label} — не меньше ${min}` })
    .max(max, { message: `${label} — не больше ${max}` })
    .nullable();

const optionalText = (label: string, max: number) =>
  string().max(max, { message: `${label} — не длиннее ${max} символов` });

const formatValue = custom<IActivityFormat>((value) => ACTIVITY_FORMATS.some((format) => format === value), {
  message: 'Выберите формат мероприятия',
});

const skillLevelValue = zodEnum(SKILL_LEVELS, { message: 'Выберите уровень' }).nullable();

// ---------- «Что» ----------

const whatShape = {
  sportId: number().int().positive({ message: 'Выберите вид спорта' }).nullable(),
  customSportName: string(),
};

type IWhatValues = Pick<IEventWizardValues, keyof typeof whatShape>;

/** Ровно одно: вид спорта из справочника или свой вариант длиной 2..60 символов. */
const refineWhat = (values: IWhatValues, ctx: RefinementCtx) => {
  const customName = cleanCustomSportName(values.customSportName);

  if (values.sportId !== null) {
    if (customName !== '') {
      ctx.addIssue({
        code: 'custom',
        path: ['customSportName'],
        message: 'Выберите вид спорта из списка или укажите свой — что-то одно',
      });
    }
    return;
  }

  if (customName === '') {
    ctx.addIssue({ code: 'custom', path: ['sportId'], message: 'Выберите вид спорта или укажите свой' });
  } else if (customName.length < L.customSportNameMin) {
    ctx.addIssue({
      code: 'custom',
      path: ['customSportName'],
      message: `Название вида спорта — не короче ${L.customSportNameMin} символов`,
    });
  } else if (customName.length > L.customSportNameMax) {
    ctx.addIssue({
      code: 'custom',
      path: ['customSportName'],
      message: `Название вида спорта — не длиннее ${L.customSportNameMax} символов`,
    });
  }
};

// ---------- «Когда» ----------

const isoOrEmpty = (message: string) =>
  string().refine((value) => value === '' || parseIsoDateTime(value) !== null, { message });

const whenShape = {
  startsAt: isoOrEmpty('Укажите дату и время начала'),
  durationMinutes: optionalInteger('Длительность в минутах', L.durationMin, L.durationMax),
  endsAt: isoOrEmpty('Укажите дату и время окончания'),
  allowLateJoin: boolean(),
};

type IWhenValues = Pick<IEventWizardValues, keyof typeof whenShape>;

/** Начало — в будущем; нужна длительность (15..720 минут) или окончание позже начала. */
const refineWhen = (values: IWhenValues, ctx: RefinementCtx, now: () => Date) => {
  const startsAt = parseIsoDateTime(values.startsAt);

  if (values.startsAt === '') {
    ctx.addIssue({ code: 'custom', path: ['startsAt'], message: 'Укажите дату и время начала' });
  } else if (startsAt !== null && startsAt <= now().getTime()) {
    ctx.addIssue({ code: 'custom', path: ['startsAt'], message: 'Начало должно быть в будущем' });
  }

  if (values.endsAt !== '') {
    const endsAt = parseIsoDateTime(values.endsAt);
    if (startsAt !== null && endsAt !== null && endsAt <= startsAt) {
      ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'Окончание должно быть позже начала' });
    }
  } else if (values.durationMinutes === null) {
    ctx.addIssue({ code: 'custom', path: ['durationMinutes'], message: 'Укажите, сколько продлится встреча' });
  }
};

// ---------- «Где» ----------

const whereShape = {
  locationType: zodEnum(['offline', 'online'], { message: 'Выберите: офлайн или онлайн' }),
  location: optionalText('Адрес', L.locationMax),
  latitude: number().min(-90).max(90).nullable(),
  longitude: number().min(-180).max(180).nullable(),
  onlineLink: string(),
};

type IWhereValues = Pick<IEventWizardValues, keyof typeof whereShape>;

/** Офлайн — адрес и точка на карте обязательны; онлайн — только корректная ссылка, адрес не нужен. */
const refineWhere = (values: IWhereValues, ctx: RefinementCtx) => {
  if (values.locationType === 'online') {
    const link = parseOnlineLink(values.onlineLink);
    if ('error' in link) {
      ctx.addIssue({ code: 'custom', path: ['onlineLink'], message: link.error });
    }
    return;
  }

  if (values.location.trim() === '') {
    ctx.addIssue({ code: 'custom', path: ['location'], message: 'Укажите адрес' });
  }
  if (values.latitude === null || values.longitude === null) {
    ctx.addIssue({ code: 'custom', path: ['latitude'], message: 'Отметьте место на карте' });
  }
};

// ---------- «Описание» ----------

const descriptionShape = {
  title: string()
    .trim()
    .min(1, { message: 'Придумайте название' })
    .max(L.titleMax, { message: `Название — не длиннее ${L.titleMax} символов` }),
  description: string()
    .trim()
    .min(1, { message: 'Опишите встречу хотя бы одной строкой' })
    .max(L.descriptionMax, { message: `Описание — не длиннее ${L.descriptionMax} символов` }),
};

// ---------- Блоки настроек ----------

const settingsShape = {
  specialGroupId: number().int().positive().nullable(),
  format: formatValue,
  registrationMode: zodEnum(['free', 'application'], { message: 'Выберите режим записи' }).nullable(),
  minParticipants: optionalInteger('Минимум участников', L.participantsMin, L.int4Max),
  maxParticipants: optionalInteger('Максимум участников', L.participantsMin, L.int4Max),
  teamCount: optionalInteger('Число команд', L.teamCountMin, L.teamCountMax),
  teamSize: optionalInteger('Размер команды', L.teamSizeMin, L.teamSizeMax),
  roles: custom<IEventWizardValues['roles']>(),
  levelMin: skillLevelValue,
  levelMax: skillLevelValue,
  beginnerFriendly: boolean(),
  minAge: optionalInteger('Минимальный возраст', L.ageMin, L.ageMax),
  maxAge: optionalInteger('Максимальный возраст', L.ageMin, L.ageMax),
  hostName: optionalText('Ведущий', L.hostNameMax),
  conditions: optionalText('Условия', L.conditionsMax),
  equipment: array(
    string()
      .trim()
      .min(1, { message: 'Пустой пункт в «Что взять с собой»' })
      .max(L.equipmentItemMax, { message: `Пункт «Что взять» — не длиннее ${L.equipmentItemMax} символов` }),
  ).max(L.equipmentMax, { message: `В «Что взять с собой» — не больше ${L.equipmentMax} пунктов` }),
  prizes: optionalText('Призы', L.prizesMax),
  applicationQuestion: optionalText('Вопрос к заявке', L.applicationQuestionMax),
  privateInfo: optionalText('Информация для участников', L.privateInfoMax),
};

type ISettingsValues = Pick<IEventWizardValues, keyof typeof settingsShape>;

const levelRank = (level: ISkillLevel) => SKILL_LEVELS.indexOf(level);

/**
 * Кросс-проверки блоков настроек. Повторяет правила бэкенда (`activity-format.ts`, 02 разд. 2.3):
 * пары «минимум ≤ максимум», команды только у игры с составом и командного формата,
 * допустимый режим записи и обязательные поля формата (`skillLevel` формата → `levelMin`).
 */
const refineSettings = (values: ISettingsValues, ctx: RefinementCtx, formats: IActivityFormatMeta[]) => {
  const { minParticipants, maxParticipants, minAge, maxAge, levelMin, levelMax, teamCount, teamSize } = values;

  if (minParticipants !== null && maxParticipants !== null && minParticipants > maxParticipants) {
    ctx.addIssue({ code: 'custom', path: ['maxParticipants'], message: 'Минимум участников больше максимума' });
  }
  if (minAge !== null && maxAge !== null && minAge > maxAge) {
    ctx.addIssue({ code: 'custom', path: ['maxAge'], message: 'Минимальный возраст больше максимального' });
  }
  if (levelMin !== null && levelMax !== null && levelRank(levelMin) > levelRank(levelMax)) {
    ctx.addIssue({ code: 'custom', path: ['levelMax'], message: 'Уровень «от» выше уровня «до»' });
  }

  const hasTeams = teamCount !== null || teamSize !== null;
  if (hasTeams && !TEAM_FORMATS.includes(values.format)) {
    ctx.addIssue({
      code: 'custom',
      path: ['teamCount'],
      message: 'Команды бывают только у игры с составом и командного формата',
    });
  } else if ((teamCount === null) !== (teamSize === null)) {
    ctx.addIssue({ code: 'custom', path: ['teamCount'], message: 'Укажите и число команд, и размер команды' });
  }

  const meta = formats.find((item) => item.format === values.format);
  if (!meta) {
    ctx.addIssue({ code: 'custom', path: ['format'], message: 'Этот формат недоступен. Обновите страницу.' });
    return;
  }

  const registrationMode = getEffectiveRegistrationMode(values);
  if (!meta.allowedModes.some((mode) => mode === registrationMode)) {
    ctx.addIssue({
      code: 'custom',
      path: ['registrationMode'],
      message: 'Этот формат не допускает выбранный режим записи',
    });
  }

  const required = new Set<string>(meta.requiredFields);
  if (required.has('minParticipants') && minParticipants === null) {
    ctx.addIssue({ code: 'custom', path: ['minParticipants'], message: 'Укажите минимум участников' });
  }
  if (required.has('maxParticipants') && maxParticipants === null) {
    ctx.addIssue({ code: 'custom', path: ['maxParticipants'], message: 'Укажите максимум участников' });
  }
  if ((required.has('skillLevel') || required.has('levelMin')) && levelMin === null) {
    ctx.addIssue({ code: 'custom', path: ['levelMin'], message: 'Укажите уровень участников' });
  }
  if (required.has('hostName') && values.hostName.trim() === '') {
    ctx.addIssue({ code: 'custom', path: ['hostName'], message: 'Укажите ведущего или тренера' });
  }

  if (values.format === 'head_to_head') {
    if (minParticipants !== null && minParticipants < L.headToHeadParticipantsMin) {
      ctx.addIssue({
        code: 'custom',
        path: ['minParticipants'],
        message: `Для этого формата — от ${L.headToHeadParticipantsMin} участников`,
      });
    }
    if (maxParticipants !== null && maxParticipants > L.headToHeadParticipantsMax) {
      ctx.addIssue({
        code: 'custom',
        path: ['maxParticipants'],
        message: `Для этого формата — до ${L.headToHeadParticipantsMax} участников`,
      });
    }
  }

  if (values.format === 'team' && (minParticipants !== null || maxParticipants !== null)) {
    ctx.addIssue({
      code: 'custom',
      path: ['maxParticipants'],
      message: 'Командный формат собирается из команд — лимиты участников не нужны',
    });
  }
};

/** Ссылка онлайн-встречи уходит в приватный текст вместе с тем, что добавил организатор, — в сумме не больше лимита. */
const refineOnlinePrivateInfo = (values: IEventWizardValues, ctx: RefinementCtx) => {
  if (values.locationType !== 'online') return;
  const link = parseOnlineLink(values.onlineLink);
  if ('error' in link) return;
  if (composeOnlinePrivateInfo(link.url, values.privateInfo).length > L.privateInfoMax) {
    ctx.addIssue({
      code: 'custom',
      path: ['privateInfo'],
      message: `Ссылка и этот текст вместе — не длиннее ${L.privateInfoMax} символов`,
    });
  }
};

// ---------- Сборка ----------

const defaultNow = () => new Date();

export const whatStepSchema: ZodType<IWhatValues> = object(whatShape).superRefine(refineWhat);

export const createWhenStepSchema = (now: () => Date = defaultNow): ZodType<IWhenValues> =>
  object(whenShape).superRefine((values, ctx) => refineWhen(values, ctx, now));

export const whereStepSchema: ZodType<IWhereValues> = object(whereShape).superRefine(refineWhere);

export const descriptionStepSchema: ZodType<Pick<IEventWizardValues, keyof typeof descriptionShape>> =
  object(descriptionShape);

export const createSettingsSchema = (formats: IActivityFormatMeta[]): ZodType<ISettingsValues> =>
  object(settingsShape).superRefine((values, ctx) => refineSettings(values, ctx, formats));

/**
 * Схема всей формы мастера: шаги + блоки настроек. Используется как `zodResolver` формы и для
 * финальной проверки перед «Опубликовать».
 */
export const createEventWizardSchema = ({
  now = defaultNow,
  formats,
}: IEventWizardSchemaContext): ZodType<IEventWizardValues> =>
  object({ ...whatShape, ...whenShape, ...whereShape, ...descriptionShape, ...settingsShape }).superRefine(
    (values, ctx) => {
      refineWhat(values, ctx);
      refineWhen(values, ctx, now);
      refineWhere(values, ctx);
      refineSettings(values, ctx, formats);
      refineOnlinePrivateInfo(values, ctx);
    },
  );
