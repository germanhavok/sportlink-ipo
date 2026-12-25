import { describe, expect, it } from 'vitest';
import { getMaxParticipantsLabel, mergeEventPages } from './events';

describe('мероприятия организации', () => {
  it('склеивает страницы без повторов и сохраняет порядок', () => {
    const merged = mergeEventPages([{ items: [{ id: 1 }, { id: 2 }] }, { items: [{ id: 2 }, { id: 3 }] }]);

    expect(merged.map((item) => item.id)).toEqual([1, 2, 3]);
  });

  it('склоняет «участников» после «до»', () => {
    expect(getMaxParticipantsLabel(1)).toBe('до 1 участника');
    expect(getMaxParticipantsLabel(2)).toBe('до 2 участников');
    expect(getMaxParticipantsLabel(11)).toBe('до 11 участников');
    expect(getMaxParticipantsLabel(21)).toBe('до 21 участника');
  });
});
