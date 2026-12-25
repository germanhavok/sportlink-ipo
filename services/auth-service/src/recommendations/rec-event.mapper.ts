import { ActivityEvent } from "../events/activity-event.entity";
import { eventCapacity, TakenSeat } from "../events/event-projection";
import { OrganizationStatus } from "../organizations/organization-status.enum";
import { RecEvent } from "./scoring/scoring.types";

/**
 * Переводит мероприятие со связями и его подтверждённые места во вход
 * подсчёта рекомендаций. Длительность без `endsAt` — из снимка шаблона
 * вида спорта; команда без лимита считается всегда с местами.
 * Возрастные ограничения передаёт из мероприятия без подстановки границ.
 */
export function toRecEvent(
  event: ActivityEvent,
  confirmed: readonly TakenSeat[],
): RecEvent {
  const capacity = eventCapacity(event);
  return {
    id: event.id,
    minAge: event.minAge ?? null,
    maxAge: event.maxAge ?? null,
    specialGroupId: event.specialGroupId ?? null,
    specialGroup: event.specialGroup
      ? { id: event.specialGroup.id, name: event.specialGroup.name }
      : null,
    status: event.status,
    sport: {
      id: event.sport.id,
      name: event.sport.name,
      isAdminDefined: event.sport.isAdminDefined,
    },
    organizerUserId: event.organizerUserId,
    organizationVerified:
      event.organization?.status === OrganizationStatus.Approved,
    locationType: event.locationType,
    latitude: event.latitude,
    longitude: event.longitude,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    durationMinutes: event.templateSnapshot?.template.durationMinutes ?? null,
    allowLateJoin: event.allowLateJoin,
    levelMin: event.levelMin,
    levelMax: event.levelMax,
    beginnerFriendly: event.beginnerFriendly,
    spotsLeft:
      capacity === null ? null : Math.max(0, capacity - confirmed.length),
    waitlistEnabled: event.waitlistEnabled,
    participantsCount: confirmed.length,
    roleSlots: (event.roleSlots ?? []).map((slot) => ({
      code: slot.code,
      name: slot.name,
      capacity: slot.capacity,
      taken: confirmed.filter((seat) => seat.roleSlotId === slot.id).length,
    })),
    teams: (event.teams ?? []).map((team) => ({
      capacity: team.capacity ?? Number.POSITIVE_INFINITY,
      membersCount: confirmed.filter((seat) => seat.teamId === team.id).length,
      lookingFor: team.lookingFor,
    })),
    roleNames: Object.fromEntries(
      event.roles.map((role) => [role.code, role.name]),
    ),
  };
}
