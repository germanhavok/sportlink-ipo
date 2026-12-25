import type { IMe } from '@/shared/api/auth/model/types';
import type { components } from '@/shared/api/schema/auth-service';

export type ITeamsEvent = Pick<
  components['schemas']['EventDetailsDto'],
  'format' | 'teams' | 'roleSlots' | 'teamCount' | 'myParticipation'
> &
  Partial<Pick<components['schemas']['EventDetailsDto'], 'waitlistEnabled' | 'registrationMode' | 'isBanned'>>;
export type ITeamSelection = Pick<components['schemas']['JoinEventDto'], 'teamId' | 'roleSlotId'>;

/** Возвращает доступность команд и права действующего капитана по текущей записи. */
export const getTeamOptions = (event: ITeamsEvent, me: Pick<IMe, 'id' | 'role'> | null) => {
  const canWaitlist = event.waitlistEnabled === true && event.registrationMode === 'free';
  const participation = me ? event.myParticipation : null;
  const hasParticipation = !!participation && ['confirmed', 'pending', 'waitlisted'].includes(participation.status);
  const teams = event.teams.map((team) => {
    const isMine = hasParticipation && participation?.teamId === team.id;
    return {
      ...team,
      isMine,
      isFull: team.capacity !== null && team.taken >= team.capacity,
      canJoinWithoutRole:
        team.capacity === null ||
        team.capacity - team.taken >
          event.roleSlots
            .filter((slot) => slot.teamId === team.id)
            .reduce((count, slot) => count + Math.max(0, slot.capacity - slot.taken), 0),
      canEdit: me?.role === 'user' && team.captain?.id === me.id && isMine && participation?.status === 'confirmed',
    };
  });
  const limitReached = event.teamCount !== null && teams.length >= event.teamCount;
  return {
    teams,
    canWaitlist,
    canChooseAny: teams.some((team) => !team.isFull && team.canJoinWithoutRole),
    canCreate: event.format === 'team' && me?.role === 'user' && !event.isBanned && !hasParticipation && !limitReached,
    limitReached,
  };
};

/** Показывает общие роли и роли выбранной команды; «Любая» не привязывает запись к чужому слоту. */
export const getRoleOptions = (event: ITeamsEvent, teamId?: number) =>
  event.roleSlots
    .filter((slot) =>
      event.teams.length === 0 ? slot.teamId === null : teamId !== undefined && slot.teamId === teamId,
    )
    .map((slot) => ({ ...slot, isFull: slot.taken >= slot.capacity }));

/** Проверяет принадлежность команды и роли; при свободной записи с листом ожидания разрешает занятые места. */
export const isTeamSelectionAvailable = (event: ITeamsEvent, selection: ITeamSelection) => {
  const teams = getTeamOptions(event, null);
  const needsTeam = event.format === 'team' || (event.format === 'player_game' && event.teams.length > 0);
  if (selection.teamId !== undefined) {
    if (!teams.teams.some((team) => team.id === selection.teamId && (teams.canWaitlist || !team.isFull))) return false;
    if (
      selection.roleSlotId === undefined &&
      !teams.canWaitlist &&
      !teams.teams.some((team) => team.id === selection.teamId && team.canJoinWithoutRole)
    )
      return false;
  } else if (needsTeam && !(teams.canWaitlist ? teams.teams.length > 0 : teams.canChooseAny)) return false;
  return (
    selection.roleSlotId === undefined ||
    getRoleOptions(event, selection.teamId).some(
      (slot) => slot.id === selection.roleSlotId && (teams.canWaitlist || !slot.isFull),
    )
  );
};
