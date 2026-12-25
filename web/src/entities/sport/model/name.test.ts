import { describe, expect, it } from 'vitest';
import { getEventSportName, isCustomSport } from './name';

describe('название вида спорта мероприятия', () => {
  it('отличает свой вариант по isAdminDefined', () => {
    expect(getEventSportName({ sport: { name: 'Футбол', isAdminDefined: true } })).toBe('Футбол');
    expect(getEventSportName({ sport: { name: 'Падел', isAdminDefined: false } })).toBe('Падел (свой вариант)');
  });
});

describe('вид спорта в списке организации', () => {
  it('помечает только свои варианты', () => {
    expect(isCustomSport({ isAdminDefined: false })).toBe(true);
    expect(isCustomSport({ isAdminDefined: true })).toBe(false);
  });
});
