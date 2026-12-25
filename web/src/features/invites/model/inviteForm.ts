import type { IEvent } from '@/entities/event';
import { formatEventDateTime } from '@/shared/lib/date';
import { pluralRu } from '@/shared/lib/plural';
import type { IChoiceOption } from '@/shared/ui/form/model/types';
import { infer as InferType, object, string } from 'zod';
import {
  buildCreateInviteRequest,
  getDefaultInviteExpiryPreset,
  getInviteExpiryOptions,
  INVITE_LABEL_MAX_LENGTH,
  INVITE_MAX_USES_CHOICES,
  type ICreateInviteRequest,
  type IInvite,
  type IInviteExpiryPreset,
} from './invites';

/** Что формы приглашения берут из карточки мероприятия: сроки и состав по командам и ролям. */
export type IInviteEventSource = Pick<IEvent, 'startsAt' | 'endsAt' | 'teams' | 'roleSlots'>;

/** Значение чипа «Любая»: в запрос поле не попадает. */
export const INVITE_ANY_CHOICE = 'any';

export const INVITE_USAGE_SINGLE = 'single';
export const INVITE_USAGE_MULTI = 'multi';

const DEFAULT_MAX_USES_CHOICE = String(INVITE_MAX_USES_CHOICES[1]);

export const inviteCreateFormSchema = object({
  label: string()
    .trim()
    .max(INVITE_LABEL_MAX_LENGTH, { message: `Не больше ${INVITE_LABEL_MAX_LENGTH} символов` }),
  teamId: string().nullable(),
  roleSlotId: string().nullable(),
  expiry: string(),
  usage: string(),
  maxUses: string().nullable(),
});

export type IInviteCreateFormValues = InferType<typeof inviteCreateFormSchema>;

export const getInviteCreateInitialValues = (event: IInviteEventSource, now: Date): IInviteCreateFormValues => ({
  label: '',
  teamId: INVITE_ANY_CHOICE,
  roleSlotId: INVITE_ANY_CHOICE,
  expiry: getDefaultInviteExpiryPreset(event, now) ?? 'start',
  usage: INVITE_USAGE_SINGLE,
  maxUses: DEFAULT_MAX_USES_CHOICE,
});

const ANY_OPTION: IChoiceOption = { value: INVITE_ANY_CHOICE, label: 'Любая' };

const parseId = (value: string | null | undefined): number | null => {
  if (!value || value === INVITE_ANY_CHOICE) return null;
  const id = Number(value);
  return Number.isInteger(id) ? id : null;
};

export const formatFree = (capacity: number | null, taken: number): { text: string | undefined; isFull: boolean } => {
  if (capacity === null) return { text: undefined, isFull: false };
  const free = Math.max(capacity - taken, 0);
  return { text: free > 0 ? `свободно ${free} из ${capacity}` : 'мест нет', isFull: free === 0 };
};

/** Чипы команд мероприятия; пусто, если команд нет — тогда вопрос не задаётся. */
export const getInviteTeamOptions = (event: Pick<IEvent, 'teams'>): IChoiceOption[] =>
  event.teams.length === 0
    ? []
    : [
        ANY_OPTION,
        ...event.teams.map((team) => {
          const free = formatFree(team.capacity, team.taken);
          return { value: String(team.id), label: team.name, description: free.text, isDisabled: free.isFull };
        }),
      ];

/**
 * Чипы ролей выбранной команды (без команды — ролей мероприятия в целом). Занятые слоты недоступны:
 * по такой ссылке записаться всё равно не получится. Пусто, если ролей нет.
 */
export const getInviteRoleOptions = (
  event: Pick<IEvent, 'roleSlots'>,
  teamValue: string | null | undefined,
): IChoiceOption[] => {
  const teamId = parseId(teamValue);
  const slots = event.roleSlots.filter((slot) => slot.teamId === teamId);
  return slots.length === 0
    ? []
    : [
        ANY_OPTION,
        ...slots.map((slot) => {
          const free = formatFree(slot.capacity, slot.taken);
          return { value: String(slot.id), label: slot.name, description: free.text, isDisabled: free.isFull };
        }),
      ];
};

/** Сроки «Сутки / Неделя / До начала» с конкретным моментом под названием, чтобы не гадать, когда закончится. */
export const getInviteExpiryChoiceOptions = (event: IInviteEventSource, now: Date): IChoiceOption[] =>
  getInviteExpiryOptions(event, now).map((option) => ({
    value: option.preset,
    label: option.label,
    description: formatEventDateTime(option.expiresAt),
  }));

export const INVITE_USAGE_OPTIONS: IChoiceOption[] = [
  { value: INVITE_USAGE_SINGLE, label: 'Одноразовая', description: 'для одного человека' },
  { value: INVITE_USAGE_MULTI, label: 'Многоразовая', description: 'для нескольких' },
];

export const INVITE_MAX_USES_OPTIONS: IChoiceOption[] = INVITE_MAX_USES_CHOICES.map((count) => ({
  value: String(count),
  label: String(count),
}));

/** Значения формы → тело запроса. Роль из команды подтягивает и команду, даже если её не выбрали отдельно. */
export const toCreateInviteRequest = (
  values: IInviteCreateFormValues,
  event: IInviteEventSource,
  now: Date,
): ICreateInviteRequest => {
  const roleSlotId = parseId(values.roleSlotId);
  const slot = roleSlotId === null ? undefined : event.roleSlots.find((item) => item.id === roleSlotId);
  const isMulti = values.usage === INVITE_USAGE_MULTI;

  return buildCreateInviteRequest(
    {
      label: values.label,
      teamId: parseId(values.teamId) ?? slot?.teamId ?? null,
      roleSlotId,
      expiry: values.expiry as IInviteExpiryPreset,
      maxUses: isMulti ? Number(values.maxUses ?? DEFAULT_MAX_USES_CHOICE) : 1,
    },
    event,
    now,
  );
};

const MAX_USES_FORMS = ['человека', 'человек', 'человек'] as const;

/** «Одноразовая» или «Многоразовая, до 5 человек». */
export const formatInviteKind = (maxUses: number): string =>
  maxUses <= 1 ? 'Одноразовая' : `Многоразовая, до ${maxUses} ${pluralRu(maxUses, MAX_USES_FORMS)}`;

/** Для кого и куда ведёт ссылка: подпись не входит, её показывают отдельно. */
export const describeInviteTarget = (
  invite: Pick<IInvite, 'teamId' | 'roleSlotId'>,
  event: Pick<IEvent, 'teams' | 'roleSlots'>,
): string[] => {
  const team = invite.teamId === null ? undefined : event.teams.find((item) => item.id === invite.teamId);
  const slot = invite.roleSlotId === null ? undefined : event.roleSlots.find((item) => item.id === invite.roleSlotId);
  const parts = [team && `Команда «${team.name}»`, slot && `Роль: ${slot.name}`].filter((part): part is string =>
    Boolean(part),
  );

  if (parts.length === 0 && (event.teams.length > 0 || event.roleSlots.length > 0)) {
    return ['Любая команда и роль'];
  }

  return parts;
};
