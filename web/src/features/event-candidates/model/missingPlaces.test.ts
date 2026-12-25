import { describe, expect, it } from 'vitest';
import {
  formatMissingGroupTitle,
  formatMissingRole,
  getMissingPlaces,
  type IMissingPlacesEvent,
} from './missingPlaces';

const team = (id: number, taken: number, lookingFor: string[] = [], capacity: number | null = 6) => ({
  id,
  name: `Команда ${id}`,
  capacity,
  taken,
  captain: null,
  lookingFor,
});

const slot = (id: number, code: string, capacity: number, taken: number, teamId: number | null = null) => ({
  id,
  code,
  name: code === 'goalkeeper' ? 'Вратарь' : 'Защитник',
  capacity,
  taken,
  teamId,
});

const event = (overrides: Partial<IMissingPlacesEvent> = {}): IMissingPlacesEvent => ({
  teams: [],
  roleSlots: [],
  roles: [
    { code: 'goalkeeper', name: 'Вратарь', defaultCount: 1 },
    { code: 'defender', name: 'Защитник', defaultCount: 2 },
  ],
  spotsLeft: 5,
  ...overrides,
});

describe('getMissingPlaces', () => {
  it('по командам показывает свободные слоты ролей и пропускает заполненные команды', () => {
    const groups = getMissingPlaces(
      event({
        teams: [team(1, 6), team(2, 4)],
        roleSlots: [slot(10, 'goalkeeper', 1, 1, 1), slot(11, 'goalkeeper', 1, 0, 2), slot(12, 'defender', 2, 2, 2)],
      }),
    );

    expect(groups).toEqual([
      {
        teamId: 2,
        teamName: 'Команда 2',
        freeSpots: 2,
        roles: [{ code: 'goalkeeper', name: 'Вратарь', free: 1, roleSlotId: 11 }],
      },
    ]);
    expect(formatMissingGroupTitle(groups[0]!)).toBe('Команда 2 · свободно 2 места');
    expect(formatMissingRole(groups[0]!.roles[0]!)).toBe('Вратарь — 1 место');
  });

  it('добавляет «Ищем: …» команды без слота и не дублирует роль со слотом', () => {
    const [group] = getMissingPlaces(
      event({
        teams: [team(3, 2, ['goalkeeper', 'defender'], null)],
        roleSlots: [slot(20, 'goalkeeper', 1, 0, 3)],
      }),
    );

    expect(group?.freeSpots).toBeNull();
    expect(group?.roles).toEqual([
      { code: 'goalkeeper', name: 'Вратарь', free: 1, roleSlotId: 20 },
      { code: 'defender', name: 'Защитник', free: null, roleSlotId: null },
    ]);
    expect(formatMissingRole(group!.roles[1]!)).toBe('Защитник — ищут');
  });

  it('без команд и ролей — одна общая группа со свободными местами; мест нет — пусто', () => {
    expect(getMissingPlaces(event({ roles: [] }))).toEqual([{ teamId: null, teamName: null, freeSpots: 5, roles: [] }]);
    expect(formatMissingGroupTitle({ teamId: null, teamName: null, freeSpots: null, roles: [] })).toBe('Места есть');
    expect(getMissingPlaces(event({ spotsLeft: 0, roleSlots: [slot(1, 'goalkeeper', 1, 0)] }))).toEqual([]);
  });
});
