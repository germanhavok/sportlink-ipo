import { ApiException } from "../common/api-exception";
import { ActivityEvent } from "../events/activity-event.entity";
import { ActivityFormat } from "../events/activity-format";
import { PublicParticipant } from "./participations.repository";

export const NO_PLACES_MESSAGE = "Мест нет";
export const ROLE_REQUIRED_MESSAGE =
  "Выберите роль: остались только места под роли";

export interface ParticipationPlace {
  teamId: number | null;
  roleSlotId: number | null;
}

/** Проверяет принадлежность команды и роли мероприятию, не выбирая и не резервируя место. */
export function validateParticipationPlace(
  event: ActivityEvent,
  requested: Partial<ParticipationPlace>,
): ParticipationPlace {
  const teams = event.teams ?? [];
  const slots = event.roleSlots ?? [];
  const slot =
    requested.roleSlotId == null
      ? null
      : slots.find((item) => item.id === requested.roleSlotId);
  if (requested.roleSlotId != null && !slot)
    throw ApiException.badRequest("Роль не принадлежит мероприятию");
  const teamId = requested.teamId ?? slot?.teamId ?? null;
  if (teamId !== null && !teams.some((team) => team.id === teamId))
    throw ApiException.badRequest("Команда не принадлежит мероприятию");
  if (
    slot &&
    (slot.teamId !== teamId || (teams.length > 0 && slot.teamId === null))
  )
    throw ApiException.badRequest("Роль не принадлежит выбранной команде");
  return { teamId, roleSlotId: slot?.id ?? null };
}

/** Выбирает команду и проверяет квоты по подтверждённому составу под блокировкой события. */
export function selectParticipationPlace(
  event: ActivityEvent,
  requested: Partial<ParticipationPlace>,
  confirmed: PublicParticipant[],
  checkCapacity: boolean,
): ParticipationPlace {
  const { teamId, roleSlotId } = validateParticipationPlace(event, requested);
  const teams = event.teams ?? [];
  const slots = event.roleSlots ?? [];
  const slot = slots.find((item) => item.id === roleSlotId);
  if (!teams.length && event.format === ActivityFormat.Team)
    throw ApiException.conflict("Сначала соберите команду");
  const taken = (id: number | null) =>
    confirmed.filter((p) => p.teamId === id).length;
  const candidates =
    teamId !== null
      ? teams.filter((team) => team.id === teamId)
      : [...teams].sort((a, b) => taken(a.id) - taken(b.id) || a.id - b.id);
  const places = candidates.length ? candidates : [null];
  let roleRequired = false;
  for (const team of places) {
    const selectedId = team?.id ?? null;
    const capacity = team?.capacity ?? event.maxParticipants;
    const count = team ? taken(team.id) : confirmed.length;
    if (checkCapacity && capacity !== null && count >= capacity) continue;
    if (
      slot &&
      checkCapacity &&
      confirmed.filter((p) => p.roleSlotId === slot.id).length >= slot.capacity
    )
      continue;
    if (!slot && capacity !== null) {
      const reserved = slots
        .filter((s) => s.teamId === selectedId)
        .reduce(
          (sum, s) =>
            sum +
            Math.max(
              0,
              s.capacity -
                confirmed.filter((p) => p.roleSlotId === s.id).length,
            ),
          0,
        );
      if (reserved > 0 && capacity - count <= reserved) {
        roleRequired = true;
        continue;
      }
    }
    return { teamId: selectedId, roleSlotId: slot?.id ?? null };
  }
  if (roleRequired) throw ApiException.conflict(ROLE_REQUIRED_MESSAGE);
  throw ApiException.conflict(NO_PLACES_MESSAGE);
}
