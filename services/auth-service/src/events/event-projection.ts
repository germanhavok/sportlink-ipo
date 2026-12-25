import { ActivityEvent } from "./activity-event.entity";
import { EventDto } from "./dto/event.dto";
import { eventJoinState } from "./event-rules";

/** Подтверждённое место: на мероприятии, в команде и/или в слоте роли. */
export interface TakenSeat {
  teamId: number | null;
  roleSlotId: number | null;
}

/** Вместимость: лимит участников, иначе команды × размер; null — без лимита. */
export function eventCapacity(
  event: Pick<ActivityEvent, "maxParticipants" | "teamCount" | "teamSize">,
): number | null {
  return (
    event.maxParticipants ??
    (event.teamCount !== null && event.teamSize !== null
      ? event.teamCount * event.teamSize
      : null)
  );
}

/**
 * Собирает `EventDto` с занятостью мест, команд и слотов ролей по
 * подтверждённым участиям. Закрытые сведения и счётчик заявок передаёт
 * вызывающий — они зависят от того, кто смотрит.
 */
export function projectEvent(
  event: ActivityEvent,
  confirmed: readonly TakenSeat[],
  now: Date,
  viewer: { pendingCount: number; privateInfo: string | null } = {
    pendingCount: 0,
    privateInfo: null,
  },
): EventDto {
  const capacity = eventCapacity(event);
  return {
    ...EventDto.fromEntity(event),
    teams: (event.teams ?? []).map((team) => ({
      id: team.id,
      name: team.name,
      capacity: team.capacity,
      taken: confirmed.filter((p) => p.teamId === team.id).length,
      captain: team.captain
        ? { id: team.captain.id, name: team.captain.name }
        : null,
      lookingFor: team.lookingFor,
    })),
    roleSlots: (event.roleSlots ?? []).map((slot) => ({
      id: slot.id,
      code: slot.code,
      name: slot.name,
      capacity: slot.capacity,
      teamId: slot.teamId,
      taken: confirmed.filter((p) => p.roleSlotId === slot.id).length,
    })),
    participantsCount: confirmed.length,
    pendingCount: viewer.pendingCount,
    spotsLeft:
      capacity === null ? null : Math.max(0, capacity - confirmed.length),
    joinState: eventJoinState(event, now),
    privateInfo: viewer.privateInfo,
  };
}
