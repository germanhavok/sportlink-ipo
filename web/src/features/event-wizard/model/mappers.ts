import { getEffectiveRegistrationMode, hasIndividualLimits, isEmptyValue } from './defaults';
import { composeOnlinePrivateInfo, getOnlinePlatformName, parseOnlineLink } from './onlineLink';
import { cleanCustomSportName } from './schema';
import { addMinutesToIso, toContractIso } from './time';
import type { ICreateEventRequest, ILockableEventField } from './types';
import type { IEventWizardDefaultField, IEventWizardDraft } from './values';

/** Значение `location` у онлайн-мероприятия (02, 2.3): адреса нет. */
export const ONLINE_LOCATION = 'Онлайн';

type INullableField =
  'minParticipants' | 'maxParticipants' | 'minAge' | 'maxAge' | 'teamCount' | 'teamSize' | 'levelMin' | 'levelMax';

const NULLABLE_FIELDS: readonly INullableField[] = [
  'minParticipants',
  'maxParticipants',
  'minAge',
  'maxAge',
  'teamCount',
  'teamSize',
  'levelMin',
  'levelMax',
];

const toText = (value: string): string | undefined => {
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

/**
 * Состояние мастера → тело `POST /events` (`CreateEventDto`). Вызывается после успешной проверки схемой.
 *
 * - Закреплённые справочником поля не отправляются: сервер берёт их из шаблона.
 * - Пустые строки и незаполненные поля не отправляются: сервер подставит значение шаблона.
 *   Исключение — поле, которое шаблон заполнил, а организатор очистил: уходит явное `null`, `[]` или `''`,
 *   чтобы сервер не вернул значение шаблона.
 * - Даты — в UTC с секундами (как требует контракт); окончание — явное или «начало + длительность».
 * - Режим записи — выбранный или по формату.
 * - Командный формат: лимиты участников уходят явным `null` (сервер их не допускает).
 * - Цены нет: платные мероприятия на платформе запрещены.
 */
export const toCreateEventDto = (draft: IEventWizardDraft): ICreateEventRequest => {
  const { values, lockedFields, defaults } = draft;
  const locked = new Set<ILockableEventField>(lockedFields);
  const isLocked = (field: string) => locked.has(field as ILockableEventField);
  const wasDefaulted = (field: IEventWizardDefaultField) => defaults !== null && !isEmptyValue(defaults[field]);

  const startsAt = toContractIso(values.startsAt);
  if (startsAt === null) {
    throw new Error('Укажите дату и время начала');
  }

  const request: ICreateEventRequest = {
    specialGroupId: values.specialGroupId,
    title: values.title.trim(),
    description: values.description.trim(),
    startsAt,
    location: ONLINE_LOCATION,
    beginnerFriendly: values.beginnerFriendly,
  };

  if (values.sportId !== null) {
    request.sportId = values.sportId;
  } else {
    const customSportName = cleanCustomSportName(values.customSportName);
    if (customSportName === '') {
      throw new Error('Выберите вид спорта или укажите свой');
    }
    request.customSportName = customSportName;
  }

  const endsAt =
    values.endsAt !== ''
      ? toContractIso(values.endsAt)
      : values.durationMinutes !== null
        ? addMinutesToIso(startsAt, values.durationMinutes)
        : null;
  if (endsAt !== null) {
    request.endsAt = endsAt;
  }

  if (!isLocked('format')) {
    request.format = values.format;
  }
  const registrationMode = getEffectiveRegistrationMode(values);
  if (!isLocked('registrationMode')) {
    request.registrationMode = registrationMode;
  }
  if (!isLocked('allowLateJoin')) {
    request.allowLateJoin = values.allowLateJoin;
  }

  if (!isLocked('locationType')) {
    request.locationType = values.locationType;
  }
  if (values.locationType === 'offline') {
    if (values.latitude === null || values.longitude === null) {
      throw new Error('Отметьте место на карте');
    }
    request.location = values.location.trim();
    request.latitude = values.latitude;
    request.longitude = values.longitude;
  } else {
    const link = parseOnlineLink(values.onlineLink);
    if ('error' in link) {
      throw new Error(link.error);
    }
    // Площадка видна всем, ссылка — только автору и подтверждённым, поэтому она уходит в приватный текст.
    request.onlinePlatform = getOnlinePlatformName(link.url);
    request.privateInfo = composeOnlinePrivateInfo(link.url, values.privateInfo);
  }

  // Командный формат без лимитов участников: явный `null`, иначе сервер подставит лимиты шаблона и откажет.
  const explicitNull = new Set<INullableField>(
    hasIndividualLimits(values.format) ? [] : ['minParticipants', 'maxParticipants'],
  );
  for (const field of NULLABLE_FIELDS) {
    const value = values[field];
    if (isLocked(field)) continue;
    if (value !== null) {
      Object.assign(request, { [field]: value });
    } else if (wasDefaulted(field) || explicitNull.has(field)) {
      Object.assign(request, { [field]: null });
    }
  }

  if (!isLocked('roles') && (values.roles.length > 0 || wasDefaulted('roles'))) {
    request.roles = values.roles.map(({ code, name, capacity }) => ({
      code,
      name: name.trim(),
      defaultCount: capacity,
    }));
  }

  const equipment = values.equipment.map((item) => item.trim()).filter((item) => item !== '');
  if (equipment.length > 0 || wasDefaulted('equipment')) {
    request.equipment = equipment;
  }

  const conditions = toText(values.conditions);
  if (conditions !== undefined) {
    request.conditions = conditions;
  } else if (wasDefaulted('conditions')) {
    request.conditions = '';
  }

  const hostName = toText(values.hostName);
  if (hostName !== undefined) {
    request.hostName = hostName;
  }
  const prizes = toText(values.prizes);
  if (prizes !== undefined) {
    request.prizes = prizes;
  }
  const privateInfo = toText(values.privateInfo);
  if (values.locationType !== 'online' && privateInfo !== undefined) {
    request.privateInfo = privateInfo;
  }
  const applicationQuestion = toText(values.applicationQuestion);
  if (applicationQuestion !== undefined && registrationMode === 'application') {
    request.applicationQuestion = applicationQuestion;
  }

  return request;
};
