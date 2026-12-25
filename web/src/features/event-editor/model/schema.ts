import { EVENT_FORMAT_LABELS, type IEvent } from '@/entities/event';
import type { IActivityFormatMeta } from '@/shared/api/myEvents';
import { getEventInputTimeZone } from '@/shared/lib/zoned-input';
import { zodResolver } from '@hookform/resolvers/zod';
import { infer as InferType, object, RefinementCtx, string } from 'zod';
import { EVENT_EDITOR_LIMITS as L } from './limits';
import type { IEventEditorFormValues } from './transforms';
import { fromIsoDateTime, fromOptionalInteger, toIsoDateTime, toOptionalInteger } from './transforms';

const isEmptyOr = (predicate: (value: string) => boolean) => (value: string) => value === '' || predicate(value);

const isIntegerInRange = (value: string, min: number, max: number) => {
  const parsed = toOptionalInteger(value);
  return parsed !== null && Number.isInteger(parsed) && parsed >= min && parsed <= max;
};

const filledNumberOr = (value: string): number | undefined => {
  const parsed = toOptionalInteger(value);
  return parsed !== null && !Number.isNaN(parsed) ? parsed : undefined;
};

const formatValue = string().refine((value) => Object.hasOwn(EVENT_FORMAT_LABELS, value), {
  message: 'Выберите формат мероприятия',
});

const registrationModeValue = string().refine((value) => value === 'free' || value === 'application', {
  message: 'Выберите режим записи',
});

const optionalIntegerField = (label: string, min: number, max: number) =>
  string()
    .trim()
    .refine(
      isEmptyOr((value) => isIntegerInRange(value, min, max)),
      {
        message: `${label} — целое число от ${min} до ${max}`,
      },
    );

const localDateTimeField = (label: string, timeZone?: string) =>
  string().refine((value) => value === '' || toIsoDateTime(value, timeZone) !== null, {
    message: `${label} — укажите дату и время`,
  });

/** Скалярные проверки, не зависящие от выбранного формата: длины, диапазоны, парность ценовых полей. */
export const eventEditorBaseShape = {
  specialGroupId: optionalIntegerField('Группа', 1, 2147483647),
  sportId: string().refine((value) => isIntegerInRange(value, 1, 2147483647), { message: 'Выберите вид спорта' }),
  title: string()
    .trim()
    .min(1, { message: 'Укажите название' })
    .max(L.titleMax, { message: `Название — не длиннее ${L.titleMax} символов` }),
  description: string()
    .trim()
    .min(1, { message: 'Опишите мероприятие' })
    .max(L.descriptionMax, { message: `Описание — не длиннее ${L.descriptionMax} символов` }),
  location: string()
    .trim()
    .min(1, { message: 'Укажите место проведения' })
    .max(L.locationMax, { message: `Место — не длиннее ${L.locationMax} символов` }),
  conditions: string()
    .trim()
    .max(L.conditionsMax, { message: `Условия — не длиннее ${L.conditionsMax} символов` }),
  format: formatValue,
  registrationMode: registrationModeValue,
  startsAt: localDateTimeField('Начало').refine((value) => value !== '', { message: 'Укажите начало мероприятия' }),
  endsAt: localDateTimeField('Окончание'),
  minParticipants: optionalIntegerField('Минимум участников', L.participantsMin, 2147483647),
  maxParticipants: optionalIntegerField('Максимум участников', L.participantsMin, 2147483647),
  skillLevel: string()
    .trim()
    .max(L.skillLevelMax, { message: `Уровень — не длиннее ${L.skillLevelMax} символов` }),
  hostName: string()
    .trim()
    .max(L.hostNameMax, { message: `Ведущий — не длиннее ${L.hostNameMax} символов` }),
  minAge: optionalIntegerField('Минимальный возраст', L.ageMin, L.ageMax),
  maxAge: optionalIntegerField('Максимальный возраст', L.ageMin, L.ageMax),
};

/**
 * Кросс-проверки, зависящие от формата и пар полей. Повторяет правила `event-rules.ts` бэкенда,
 * поэтому невалидную форму невозможно отправить: интервал времени, минимум ≤ максимум участников
 * и возраста, требования формата (игра: оба лимита; один на один: 2–4 и уровень; занятие: ведущий
 * и максимум; команда: только заявка без лимитов) и парность «цена + валюта».
 */
export const refineEventEditor = (
  formats: IActivityFormatMeta[],
  values: IEventEditorFormValues,
  ctx: RefinementCtx,
  timeZone?: string,
) => {
  const startsAt = toIsoDateTime(values.startsAt, timeZone);
  const endsAt = toIsoDateTime(values.endsAt, timeZone);

  if (startsAt && endsAt && endsAt <= startsAt) {
    ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'Окончание должно быть позже начала' });
  }

  const minParticipants = filledNumberOr(values.minParticipants);
  const maxParticipants = filledNumberOr(values.maxParticipants);
  if (minParticipants !== undefined && maxParticipants !== undefined && minParticipants > maxParticipants) {
    ctx.addIssue({ code: 'custom', path: ['maxParticipants'], message: 'Минимум участников превышает максимум' });
  }

  const minAge = filledNumberOr(values.minAge);
  const maxAge = filledNumberOr(values.maxAge);
  if (minAge !== undefined && maxAge !== undefined && minAge > maxAge) {
    ctx.addIssue({ code: 'custom', path: ['maxAge'], message: 'Минимальный возраст превышает максимальный' });
  }

  if (values.format === '') {
    return;
  }

  const meta = formats.find((item) => item.format === values.format);
  if (!meta) {
    ctx.addIssue({ code: 'custom', path: ['format'], message: 'Этот формат недоступен. Обновите справочник.' });
    return;
  }

  if (!meta.allowedModes.some((mode) => mode === values.registrationMode)) {
    ctx.addIssue({
      code: 'custom',
      path: ['registrationMode'],
      message: 'Этот формат не допускает выбранный режим записи',
    });
  }

  const required = new Set(meta.requiredFields);
  if (required.has('minParticipants') && minParticipants === undefined) {
    ctx.addIssue({ code: 'custom', path: ['minParticipants'], message: 'Укажите минимум участников' });
  }
  if (required.has('maxParticipants') && maxParticipants === undefined) {
    ctx.addIssue({ code: 'custom', path: ['maxParticipants'], message: 'Укажите максимум участников' });
  }
  if (required.has('skillLevel') && values.skillLevel.trim() === '') {
    ctx.addIssue({ code: 'custom', path: ['skillLevel'], message: 'Укажите уровень участников' });
  }
  if (required.has('hostName') && values.hostName.trim() === '') {
    ctx.addIssue({ code: 'custom', path: ['hostName'], message: 'Укажите ведущего' });
  }

  if (values.format === 'head_to_head') {
    if (minParticipants !== undefined && minParticipants < L.headToHeadParticipantsMin) {
      ctx.addIssue({
        code: 'custom',
        path: ['minParticipants'],
        message: `Для этого формата — от ${L.headToHeadParticipantsMin} участников`,
      });
    }
    if (maxParticipants !== undefined && maxParticipants > L.headToHeadParticipantsMax) {
      ctx.addIssue({
        code: 'custom',
        path: ['maxParticipants'],
        message: `Для этого формата — до ${L.headToHeadParticipantsMax} участников`,
      });
    }
  }

  if (values.format === 'team' && (minParticipants !== undefined || maxParticipants !== undefined)) {
    ctx.addIssue({
      code: 'custom',
      path: ['maxParticipants'],
      message: 'Командный формат собирается из заявок — индивидуальные лимиты не нужны',
    });
  }
};

/**
 * Собирает схему формы редактора по справочнику форматов с бэкенда: `requiredFields` и `allowedModes`
 * из метаданных определяют условные требования, поэтому схема всегда соответствует актуальным
 * правилам сервера.
 */
export const buildEventEditorFormSchema = (formats: IActivityFormatMeta[], timeZone?: string) =>
  object({
    ...eventEditorBaseShape,
    startsAt: localDateTimeField('Начало', timeZone).refine((value) => value !== '', {
      message: 'Укажите начало мероприятия',
    }),
    endsAt: localDateTimeField('Окончание', timeZone),
  }).superRefine((values, ctx) => refineEventEditor(formats, values, ctx, timeZone));

export type IEventEditorFormSchema = InferType<ReturnType<typeof buildEventEditorFormSchema>>;

export const eventEditorFormResolver = (formats: IActivityFormatMeta[], timeZone?: string) =>
  zodResolver(buildEventEditorFormSchema(formats, timeZone));

/**
 * Переводит карточку события в значения формы редактора: ISO-даты становятся календарными в поясе мероприятия
 * `datetime-local`, числа — строками, отсутствующие значения — пустыми строками.
 */
export const eventToFormValues = (
  event: IEvent,
  timeZone = getEventInputTimeZone(event.locationType),
): IEventEditorFormValues => ({
  specialGroupId: fromOptionalInteger(event.specialGroupId),
  sportId: String(event.sportId),
  title: event.title,
  description: event.description,
  location: event.location,
  conditions: event.conditions ?? '',
  format: event.format,
  registrationMode: event.registrationMode,
  startsAt: fromIsoDateTime(event.startsAt, timeZone),
  endsAt: fromIsoDateTime(event.endsAt, timeZone),
  minParticipants: fromOptionalInteger(event.minParticipants),
  maxParticipants: fromOptionalInteger(event.maxParticipants),
  skillLevel: event.skillLevel ?? '',
  hostName: event.hostName ?? '',
  minAge: fromOptionalInteger(event.minAge),
  maxAge: fromOptionalInteger(event.maxAge),
});
