import { describe, expect, it } from 'vitest';
import { getRoleOptions, getTeamOptions, isTeamSelectionAvailable, type ITeamsEvent } from './teamOptions';

const me = { id: 9, role: 'user' as const };
const makeEvent = (changes: Partial<ITeamsEvent> = {}): ITeamsEvent => ({
  format: 'team',
  teamCount: 2,
  myParticipation: null,
  teams: [
    { id: 1, name: 'Север', capacity: 2, taken: 1, captain: { id: 9, name: 'Анна' }, lookingFor: ['goalkeeper'] },
    { id: 2, name: 'Юг', capacity: 2, taken: 2, captain: null, lookingFor: [] },
  ],
  roleSlots: [],
  ...changes,
});

describe('доступность команд и ролей', () => {
  it('разрешает очередь на занятые команды и роли, сохраняя проверку принадлежности', () => {
    const event = makeEvent({
      waitlistEnabled: true,
      registrationMode: 'free',
      teams: [{ id: 2, name: 'Юг', capacity: 1, taken: 1, captain: null, lookingFor: [] }],
      roleSlots: [{ id: 21, code: 'goalkeeper', name: 'Вратарь', teamId: 2, capacity: 1, taken: 1 }],
    });
    expect(isTeamSelectionAvailable(event, {})).toBe(true);
    expect(isTeamSelectionAvailable(event, { teamId: 2, roleSlotId: 21 })).toBe(true);
    expect(isTeamSelectionAvailable(event, { teamId: 999 })).toBe(false);
    expect(isTeamSelectionAvailable(event, { teamId: 2, roleSlotId: 999 })).toBe(false);
    expect(isTeamSelectionAvailable(event, { roleSlotId: 21 })).toBe(false);
    expect(isTeamSelectionAvailable({ ...event, teams: [] }, {})).toBe(false);
    expect(isTeamSelectionAvailable({ ...event, waitlistEnabled: false }, { teamId: 2, roleSlotId: 21 })).toBe(false);
    expect(isTeamSelectionAvailable({ ...event, registrationMode: 'application' }, { teamId: 2, roleSlotId: 21 })).toBe(
      false,
    );
  });

  it('разрешает «Любая» при свободном месте и отсекает полную или удалённую команду', () => {
    const event = makeEvent();
    expect(isTeamSelectionAvailable(event, {})).toBe(true);
    expect(isTeamSelectionAvailable(event, { teamId: 1 })).toBe(true);
    expect(isTeamSelectionAvailable(event, { teamId: 2 })).toBe(false);
    expect(isTeamSelectionAvailable(event, { teamId: 999 })).toBe(false);
    expect(isTeamSelectionAvailable(makeEvent({ teams: [] }), {})).toBe(false);
    expect(isTeamSelectionAvailable(makeEvent({ format: 'player_game', teams: [], teamCount: null }), {})).toBe(true);
  });

  it('запрещает «Любая», если все команды заполнены, и поддерживает команды без лимита', () => {
    const event = makeEvent();
    expect(getTeamOptions({ ...event, teams: event.teams.slice(1) }, me).canChooseAny).toBe(false);
    expect(isTeamSelectionAvailable({ ...event, teams: [{ ...event.teams[0], capacity: null, taken: 100 }] }, {})).toBe(
      true,
    );
  });

  it('не смешивает роли разных команд и запрещает заполненный или устаревший слот', () => {
    const event = makeEvent({
      roleSlots: [
        { id: 11, code: 'goalkeeper', name: 'Вратарь', teamId: 1, capacity: 1, taken: 0 },
        { id: 12, code: 'defender', name: 'Защитник', teamId: 1, capacity: 1, taken: 1 },
        { id: 21, code: 'goalkeeper', name: 'Вратарь', teamId: 2, capacity: 1, taken: 0 },
      ],
    });
    expect(getRoleOptions(event)).toEqual([]);
    expect(getRoleOptions(event, 1).map((slot) => slot.id)).toEqual([11, 12]);
    expect(isTeamSelectionAvailable(event, { teamId: 1, roleSlotId: 11 })).toBe(true);
    expect(isTeamSelectionAvailable(event, { teamId: 1, roleSlotId: 12 })).toBe(false);
    expect(isTeamSelectionAvailable(event, { teamId: 1, roleSlotId: 21 })).toBe(false);
    expect(isTeamSelectionAvailable(event, { roleSlotId: 11 })).toBe(false);
    expect(isTeamSelectionAvailable(event, { teamId: 1, roleSlotId: 999 })).toBe(false);
  });

  it('сохраняет последние места под роли: без роли и через «Любая» записаться нельзя', () => {
    const event = makeEvent({
      roleSlots: [{ id: 11, code: 'goalkeeper', name: 'Вратарь', teamId: 1, capacity: 1, taken: 0 }],
    });
    expect(getTeamOptions(event, me).canChooseAny).toBe(false);
    expect(isTeamSelectionAvailable(event, {})).toBe(false);
    expect(isTeamSelectionAvailable(event, { teamId: 1 })).toBe(false);
    expect(isTeamSelectionAvailable(event, { teamId: 1, roleSlotId: 11 })).toBe(true);
  });

  it('показывает общие роли в мероприятии без команд', () => {
    const event = makeEvent({
      format: 'open_group',
      teams: [],
      roleSlots: [{ id: 11, code: 'leader', name: 'Ведущий', teamId: null, capacity: 1, taken: 0 }],
    });
    expect(getRoleOptions(event).map((slot) => slot.id)).toEqual([11]);
    expect(isTeamSelectionAvailable(event, { roleSlotId: 11 })).toBe(true);
  });

  it('разрешает правки только действующему капитану, отменённая запись не даёт прав', () => {
    const participation: NonNullable<ITeamsEvent['myParticipation']> = {
      id: 7,
      eventId: 3,
      status: 'confirmed',
      teamId: 1,
      roleSlotId: null,
      message: null,
      answer: null,
      decisionReason: null,
      decidedAt: null,
      firstTime: false,
      meetRequest: false,
      waitlistPosition: null,
      createdAt: '2026-10-20T00:00:00Z',
      updatedAt: '2026-10-20T00:00:00Z',
    };
    const event = makeEvent({ myParticipation: participation });
    expect(getTeamOptions(event, me).teams[0]).toMatchObject({ isMine: true, canEdit: true });
    expect(getTeamOptions(event, { id: 10, role: 'user' }).teams[0].canEdit).toBe(false);
    expect(getTeamOptions(event, null).teams[0]).toMatchObject({ isMine: false, canEdit: false });
    expect(
      getTeamOptions({ ...event, myParticipation: { ...participation, status: 'cancelled' } }, me).teams[0],
    ).toMatchObject({ isMine: false, canEdit: false });
    expect(
      getTeamOptions({ ...event, myParticipation: { ...participation, status: 'pending' } }, me).teams[0].canEdit,
    ).toBe(false);
    expect(getTeamOptions(event, me).canCreate).toBe(false);
  });

  it('соблюдает лимит команд, формат и роль создателя', () => {
    expect(getTeamOptions(makeEvent(), me)).toMatchObject({ limitReached: true, canCreate: false });
    const event = makeEvent({ teamCount: 3 });
    expect(getTeamOptions(event, me).canCreate).toBe(true);
    expect(getTeamOptions({ ...event, isBanned: true }, me).canCreate).toBe(false);
    expect(getTeamOptions({ ...event, teamCount: null }, me).canCreate).toBe(true);
    expect(getTeamOptions(event, null).canCreate).toBe(false);
    expect(getTeamOptions(event, { id: 9, role: 'organization' }).canCreate).toBe(false);
    expect(getTeamOptions({ ...event, format: 'player_game' }, me).canCreate).toBe(false);
  });
});
