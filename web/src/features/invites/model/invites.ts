import type { IStatusView } from '@/entities/event';
import { getRegisterRoute } from '@/features/registration/model/registrationType';
import type { IMe } from '@/shared/api/auth/model/types';
import type { ICreateInviteBody, IInvite, IInvitePreview, IInviteState } from '@/shared/api/invites/model/types';
import { getInviteRoute } from '@/shared/lib/constants/routesEnum';
import { formatEventDateTime } from '@/shared/lib/date';
import { CircleCheck, CircleXmark, Clock, Persons } from '@gravity-ui/icons';

export type { IInvite, IInvitePreview, IInviteState };
export type ICreateInviteRequest = ICreateInviteBody;

/** Зритель страницы приглашения: `null` — гость. */
export type IInviteViewer = Pick<IMe, 'id' | 'role'> | null;

export const INVITE_LABEL_MAX_LENGTH = 100;
export const INVITE_MAX_USES_LIMIT = 100;
/** Готовые значения для многоразовой ссылки: вводить число руками не нужно. */
export const INVITE_MAX_USES_CHOICES = [2, 5, 10, 20, 50] as const;

/** Query-параметр страницы регистрации: куда вернуться после неё. Принимается только путь приглашения. */
export const INVITE_RETURN_QUERY_PARAM = 'returnTo';

const TOKEN_PATTERN = '[A-Za-z0-9_-]{1,128}';
const INVITE_PATH_RE = new RegExp(`^/invite/(${TOKEN_PATTERN})$`);

/** Путь страницы приглашения: туда возвращаем гостя после входа и регистрации. */
export const buildInviteReturnPath = (token: string): string => getInviteRoute(token);

/**
 * Ссылка на регистрацию участника с возвратом на приглашение. Вход возвращает по тому же пути
 * через `useAuthModalStore.openWithReturn(buildInviteReturnPath(token))`.
 */
export const buildInviteRegisterPath = (token: string): string =>
  `${getRegisterRoute('user')}&${INVITE_RETURN_QUERY_PARAM}=${encodeURIComponent(buildInviteReturnPath(token))}`;

/**
 * Безопасный путь возврата из `?returnTo=`: только `/invite/<token>`, всё остальное (чужие адреса,
 * другие страницы) — `null`, чтобы параметр нельзя было использовать для открытого редиректа.
 */
export const parseInviteReturnPath = (value: string | string[] | undefined): string | null => {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw && INVITE_PATH_RE.test(raw) ? raw : null;
};

/** Токен из пути `/invite/<token>` или `null`. */
export const getInviteTokenFromPath = (path: string): string | null => INVITE_PATH_RE.exec(path)?.[1] ?? null;

/** Полная ссылка для копирования: бэкенд отдаёт относительный путь, адрес сайта берём у браузера. */
export const buildInviteAbsoluteUrl = (origin: string, relativeUrl: string): string => {
  if (/^https?:\/\//i.test(relativeUrl)) {
    return relativeUrl;
  }

  return `${origin.replace(/\/+$/, '')}/${relativeUrl.replace(/^\/+/, '')}`;
};

// Страница приглашения

export type IInviteViewKind = 'accept' | 'invalid' | 'login' | 'wrong-role';

export type IInviteInvalidReason =
  'expired' | 'exhausted' | 'revoked' | 'event_unavailable' | 'unavailable' | 'not_found';

export interface IInviteView {
  kind: IInviteViewKind;
  tone: IStatusView['tone'];
  title: string;
  /** Что случилось и что делать дальше: тупиков на странице нет. */
  message: string;
  /** Только для `invalid`. */
  reason?: IInviteInvalidReason;
}

const withFinalPeriod = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

const NEXT_STEP_NEW_LINK = 'Попросите организатора прислать новую ссылку.';

const INVALID_VIEWS: Record<
  Exclude<IInviteInvalidReason, 'event_unavailable' | 'unavailable'>,
  Omit<IInviteView, 'kind' | 'tone' | 'reason'>
> = {
  expired: { title: 'Ссылка истекла', message: `Срок действия этой ссылки закончился. ${NEXT_STEP_NEW_LINK}` },
  exhausted: {
    title: 'Ссылка уже использована',
    message: `По этой ссылке уже записались все, кому она предназначалась. ${NEXT_STEP_NEW_LINK}`,
  },
  revoked: { title: 'Ссылка отозвана', message: `Организатор отозвал эту ссылку. ${NEXT_STEP_NEW_LINK}` },
  not_found: {
    title: 'Приглашение не найдено',
    message: 'Проверьте, что ссылка скопирована целиком, или попросите организатора прислать её ещё раз.',
  },
};

/** Причина недействительности по тексту бэкенда («Ссылка истекла / уже использована / отозвана»). */
const detectInvalidReason = (text: string | null | undefined): IInviteInvalidReason => {
  const value = text?.toLowerCase() ?? '';
  if (value.includes('отозван')) return 'revoked';
  if (value.includes('истек') || value.includes('истёк')) return 'expired';
  if (value.includes('использован') || value.includes('исчерпан')) return 'exhausted';
  return 'unavailable';
};

const invalidView = (reason: IInviteInvalidReason, serverText?: string | null): IInviteView => {
  if (reason === 'unavailable') {
    return {
      kind: 'invalid',
      tone: 'warning',
      reason,
      title: 'Ссылка недействительна',
      message: `${withFinalPeriod(serverText?.trim() || 'Записаться по этой ссылке сейчас нельзя')} ${NEXT_STEP_NEW_LINK}`,
    };
  }
  if (reason === 'event_unavailable') {
    return {
      kind: 'invalid',
      tone: 'warning',
      reason,
      title: 'Мероприятие недоступно',
      message: serverText?.trim() || 'Мероприятие отменено или снято с публикации, записаться нельзя.',
    };
  }

  return { kind: 'invalid', tone: reason === 'revoked' ? 'danger' : 'warning', reason, ...INVALID_VIEWS[reason] };
};

/**
 * Что показать на странице приглашения. `preview === null` — токена нет. Сначала недействительность
 * (гостю тоже честно говорим, что ссылка не работает), затем роль зрителя: гость → вход, организация
 * и администратор → «принять может только участник», участник → кнопка «Принять приглашение».
 */
export const getInviteView = (preview: IInvitePreview | null, viewer: IInviteViewer): IInviteView => {
  if (!preview) {
    return invalidView('not_found');
  }

  if (!preview.valid) {
    return invalidView(detectInvalidReason(preview.invalidReason), preview.invalidReason);
  }

  if (preview.event.status !== 'published') {
    return invalidView('event_unavailable', preview.event.status === 'cancelled' ? 'Мероприятие отменено.' : null);
  }

  if (!viewer) {
    return {
      kind: 'login',
      tone: 'neutral',
      title: 'Войдите, чтобы принять приглашение',
      message: 'Войдите или зарегистрируйтесь — после этого вы вернётесь сюда и сразу запишетесь на мероприятие.',
    };
  }

  if (viewer.role !== 'user') {
    return {
      kind: 'wrong-role',
      tone: 'warning',
      title: 'Принять может только участник',
      message:
        'Аккаунты организаций и администраторов приглашения не принимают. Откройте ссылку из аккаунта участника.',
    };
  }

  return {
    kind: 'accept',
    tone: 'success',
    title: 'Вас приглашают на мероприятие',
    message: 'Нажмите «Принять приглашение» — вы сразу будете записаны, заявка организатору не нужна.',
  };
};

// Кабинет организатора

export type IInviteExpiryPreset = 'day' | 'week' | 'start';

export interface IInviteExpiryOption {
  preset: IInviteExpiryPreset;
  label: string;
  /** ISO-момент окончания действия ссылки. */
  expiresAt: string;
  /** Срок урезан до конца мероприятия: ссылка не может жить дольше него. */
  isCapped: boolean;
}

export type IInviteEventTiming = { startsAt: string; endsAt: string | null };

const DAY_MS = 24 * 60 * 60 * 1000;

const PRESET_LABELS: Record<IInviteExpiryPreset, string> = { day: 'Сутки', week: 'Неделя', start: 'До начала' };
const CAPPED_LABEL = 'До окончания';

const PRESET_OFFSETS: Record<IInviteExpiryPreset, (event: IInviteEventTiming, now: number) => number> = {
  day: (_event, now) => now + DAY_MS,
  week: (_event, now) => now + 7 * DAY_MS,
  start: (event) => new Date(event.startsAt).getTime(),
};

const PRESET_ORDER: readonly IInviteExpiryPreset[] = ['day', 'week', 'start'];

/**
 * Готовые сроки «Сутки / Неделя / До начала». Не позже конца мероприятия (бэкенд иначе ответит 400),
 * прошедшие отбрасываются, совпавшие по времени схлопываются: остаётся неурезанный вариант.
 * Пустой список — приглашать уже поздно.
 */
export const getInviteExpiryOptions = (event: IInviteEventTiming, now: Date): IInviteExpiryOption[] => {
  const nowMs = now.getTime();
  const endMs = new Date(event.endsAt ?? event.startsAt).getTime();

  const options = PRESET_ORDER.flatMap((preset): IInviteExpiryOption[] => {
    const nominal = PRESET_OFFSETS[preset](event, nowMs);
    const isCapped = nominal > endMs;
    const expiresMs = isCapped ? endMs : nominal;
    if (expiresMs <= nowMs) {
      return [];
    }

    return [
      {
        preset,
        label: isCapped ? CAPPED_LABEL : PRESET_LABELS[preset],
        expiresAt: new Date(expiresMs).toISOString(),
        isCapped,
      },
    ];
  });

  const chosen = new Map<string, IInviteExpiryOption>();
  for (const option of options) {
    const previous = chosen.get(option.expiresAt);
    if (!previous || (previous.isCapped && !option.isCapped)) {
      chosen.set(option.expiresAt, option);
    }
  }

  return options.filter((option) => chosen.get(option.expiresAt) === option);
};

/** Значение `expiresAt` для запроса или `null`, если такой срок сейчас недоступен. */
export const toExpiresAt = (preset: IInviteExpiryPreset, event: IInviteEventTiming, now: Date): string | null =>
  getInviteExpiryOptions(event, now).find((option) => option.preset === preset)?.expiresAt ?? null;

/** Срок по умолчанию: неделя, если доступна, иначе первый из доступных. */
export const getDefaultInviteExpiryPreset = (event: IInviteEventTiming, now: Date): IInviteExpiryPreset | null => {
  const options = getInviteExpiryOptions(event, now);
  return (options.find((option) => option.preset === 'week') ?? options[0])?.preset ?? null;
};

export interface IInviteFormValues {
  label: string;
  teamId?: number | null;
  roleSlotId?: number | null;
  expiry: IInviteExpiryPreset;
  /** `1` — одноразовая, больше — многоразовая. */
  maxUses: number;
}

/** Тело `POST /events/{id}/invites`: пустая подпись и неиспользуемые поля не отправляются. */
export const buildCreateInviteRequest = (
  values: IInviteFormValues,
  event: IInviteEventTiming,
  now: Date,
): ICreateInviteRequest => {
  const label = values.label.trim().slice(0, INVITE_LABEL_MAX_LENGTH);
  // Выбранный срок мог истечь между открытием формы и отправкой: берём ближайший из оставшихся,
  // а не создаём ссылку без срока.
  const expiresAt = toExpiresAt(values.expiry, event, now) ?? getInviteExpiryOptions(event, now).at(-1)?.expiresAt;

  return {
    maxUses: Math.min(Math.max(Math.trunc(values.maxUses) || 1, 1), INVITE_MAX_USES_LIMIT),
    ...(label ? { label } : {}),
    ...(values.teamId ? { teamId: values.teamId } : {}),
    ...(values.roleSlotId ? { roleSlotId: values.roleSlotId } : {}),
    ...(expiresAt ? { expiresAt } : {}),
  };
};

/** «использовано N из M». */
export const formatInviteUsage = (invite: Pick<IInvite, 'usedCount' | 'maxUses'>): string =>
  `использовано ${invite.usedCount} из ${invite.maxUses}`;

/** «до 2 ноября 2026 г. в 19:00» или «без срока». */
export const formatInviteExpiry = (invite: Pick<IInvite, 'expiresAt'>): string =>
  invite.expiresAt ? `до ${formatEventDateTime(invite.expiresAt)}` : 'без срока';

const INVITE_STATE_VIEWS = {
  active: { text: 'Действует', tone: 'success', icon: CircleCheck },
  expired: { text: 'Истекла', tone: 'neutral', icon: Clock },
  exhausted: { text: 'Использована', tone: 'neutral', icon: Persons },
  revoked: { text: 'Отозвана', tone: 'danger', icon: CircleXmark },
} satisfies Record<IInviteState, IStatusView>;

/** Статус ссылки текстом и иконкой (не только цветом). */
export const getInviteStateView = (invite: Pick<IInvite, 'state'>): IStatusView => INVITE_STATE_VIEWS[invite.state];
