import { describe, expect, it } from 'vitest';
import { getParticipantBadges } from './participantBadges';

describe('getParticipantBadges', () => {
  it.each([
    { firstTime: false, meetRequest: false, expected: [] },
    { firstTime: true, meetRequest: false, expected: ['Впервые'] },
    { firstTime: false, meetRequest: true, expected: ['Просит встретить'] },
    { firstTime: true, meetRequest: true, expected: ['Впервые · просит встретить'] },
  ])('firstTime=$firstTime, meetRequest=$meetRequest', ({ expected, ...flags }) => {
    expect(getParticipantBadges(flags)).toEqual(expected);
  });

  it('не помечает записи без флагов', () => {
    expect(getParticipantBadges({})).toEqual([]);
  });

  it.each([
    { firstTime: false, expected: ['Прошу встретить'] },
    { firstTime: true, expected: ['Впервые · прошу встретить'] },
  ])('показывает просьбу от первого лица в личных записях: firstTime=$firstTime', ({ firstTime, expected }) => {
    expect(getParticipantBadges({ firstTime, meetRequest: true }, 'participant')).toEqual(expected);
  });
});
