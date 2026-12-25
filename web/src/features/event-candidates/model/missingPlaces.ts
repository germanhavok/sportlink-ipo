import type { IAuthServiceSchemas } from '@/shared/api/authServiceSchemas';
import { pluralRu } from '@/shared/lib/plural';

type IEventDto = IAuthServiceSchemas['EventDto'];

/** Что нужно для расчёта: состав по командам и ролям с занятыми местами из карточки мероприятия. */
export type IMissingPlacesEvent = Pick<IEventDto, 'teams' | 'roleSlots' | 'roles' | 'spotsLeft'>;

export interface IMissingRole {
  code: string;
  name: string;
  /** Свободных мест в роли; `null` — команда ищет роль в объявлении «Ищем: …», без отдельного слота. */
  free: number | null;
  /** Слот роли, в который придёт приглашённый; `null` — роль только в «Ищем: …». */
  roleSlotId: number | null;
}

export interface IMissingGroup {
  /** `null` — места мероприятия в целом, без команды. */
  teamId: number | null;
  teamName: string | null;
  /** Свободно мест в команде или во всём мероприятии; `null` — без ограничения. */
  freeSpots: number | null;
  roles: IMissingRole[];
}

const roleName = (event: IMissingPlacesEvent, code: string): string =>
  event.roleSlots.find((slot) => slot.code === code)?.name ??
  event.roles.find((role) => role.code === code)?.name ??
  code;

/** Роли со свободными местами в слотах; повтор кода в одной группе склеивается. */
const collectSlotRoles = (event: IMissingPlacesEvent, teamId: number | null): IMissingRole[] => {
  const roles = new Map<string, IMissingRole>();
  for (const slot of event.roleSlots) {
    if (slot.teamId !== teamId) continue;
    const free = slot.capacity - slot.taken;
    if (free <= 0) continue;
    const known = roles.get(slot.code);
    if (known) {
      known.free = (known.free ?? 0) + free;
    } else {
      roles.set(slot.code, { code: slot.code, name: slot.name, free, roleSlotId: slot.id });
    }
  }
  return [...roles.values()];
};

/**
 * «Кого не хватает» — как `missingRoles` на бэкенде (E3): свободные слоты ролей и «Ищем: …» у команд
 * с местами. Группы — сначала общие места мероприятия, затем команды в порядке мероприятия.
 * Команда без ролей попадает в список, если в ней есть места: подобрать можно и без роли.
 * Общая группа без ролей нужна только мероприятию без команд — иначе места считаются по командам.
 */
export const getMissingPlaces = (event: IMissingPlacesEvent): IMissingGroup[] => {
  if (event.spotsLeft !== null && event.spotsLeft <= 0) return [];

  const groups: IMissingGroup[] = [];
  const eventRoles = collectSlotRoles(event, null);
  if (eventRoles.length > 0 || event.teams.length === 0) {
    groups.push({ teamId: null, teamName: null, freeSpots: event.spotsLeft, roles: eventRoles });
  }

  for (const team of event.teams) {
    const freeSpots = team.capacity === null ? null : team.capacity - team.taken;
    if (freeSpots !== null && freeSpots <= 0) continue;
    const roles = collectSlotRoles(event, team.id);
    for (const code of team.lookingFor) {
      if (!roles.some((role) => role.code === code)) {
        roles.push({ code, name: roleName(event, code), free: null, roleSlotId: null });
      }
    }
    groups.push({ teamId: team.id, teamName: team.name, freeSpots, roles });
  }

  return groups;
};

const formatPlaces = (count: number): string => `${count} ${pluralRu(count, ['место', 'места', 'мест'])}`;

/** «Вратарь — 1 место»; для роли из «Ищем: …» — «Вратарь — ищут». */
export const formatMissingRole = (role: IMissingRole): string =>
  `${role.name} — ${role.free === null ? 'ищут' : formatPlaces(role.free)}`;

/** «Команда 1 · свободно 3 места»; без лимита — «Свободные места есть». */
export const formatMissingGroupTitle = (group: IMissingGroup): string => {
  const spots = group.freeSpots === null ? 'места есть' : `свободно ${formatPlaces(group.freeSpots)}`;
  if (group.teamName) return `${group.teamName} · ${spots}`;
  return spots.charAt(0).toLocaleUpperCase('ru-RU') + spots.slice(1);
};
