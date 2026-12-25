import { describe, expect, it } from 'vitest';
import {
  EVENT_STARTED_HINT,
  formatBookedCount,
  getOrganizerActions,
  isUpcomingEvent,
  splitUpcomingPast,
} from './organizerCabinet';

const base = { startsAt: '2026-10-20T10:00:00Z', endsAt: '2026-10-20T12:00:00Z' } as const;
const published = { ...base, status: 'published' } as const;

describe('getOrganizerActions', () => {
  it('до начала доступны правка, отмена и заявки', () => {
    expect(getOrganizerActions(published, new Date('2026-10-19T10:00:00Z'))).toEqual({
      canEdit: true,
      canCancel: true,
      canModerateApplications: true,
      editDisabledReason: undefined,
      cancelDisabledReason: undefined,
    });
  });

  it('после начала правка и отмена неактивны с подсказкой, заявки решаются до конца', () => {
    const actions = getOrganizerActions(published, new Date('2026-10-20T11:00:00Z'));
    expect(actions).toMatchObject({ canEdit: false, canCancel: false, canModerateApplications: true });
    expect(actions.editDisabledReason).toBe(EVENT_STARTED_HINT);
    expect(actions.cancelDisabledReason).toBe(EVENT_STARTED_HINT);
  });

  it('после окончания ничего не доступно', () => {
    expect(getOrganizerActions(published, new Date('2026-10-20T13:00:00Z'))).toMatchObject({
      canEdit: false,
      canCancel: false,
      canModerateApplications: false,
    });
  });

  it('отменённое мероприятие: действий нет, причина в статусе', () => {
    const actions = getOrganizerActions(
      { ...base, status: 'cancelled', cancelReason: 'Дождь' },
      new Date('2026-10-19T10:00:00Z'),
    );
    expect(actions).toMatchObject({ canEdit: false, canCancel: false, canModerateApplications: false });
    expect(actions.statusNotice).toBe('Дождь');
  });

  it.each(['unpublished', 'deleted'] as const)('снятое модератором (%s): действий нет, причина показана', (status) => {
    const actions = getOrganizerActions(
      { ...base, status, moderationReason: 'Нарушение правил' },
      new Date('2026-10-19T10:00:00Z'),
    );
    expect(actions).toMatchObject({ canEdit: false, canCancel: false, canModerateApplications: false });
    expect(actions.statusNotice).toBe('Нарушение правил');
  });

  it('без причины даёт общий текст', () => {
    const now = new Date('2026-10-19T10:00:00Z');
    expect(getOrganizerActions({ ...base, status: 'unpublished' }, now).statusNotice).toContain('модератором');
    expect(getOrganizerActions({ ...base, status: 'cancelled' }, now).statusNotice).toContain('отменено');
  });
});

describe('formatBookedCount', () => {
  it('с лимитом и заявками', () => {
    expect(formatBookedCount({ participantsCount: 3, maxParticipants: 10, pendingCount: 2 })).toBe(
      'записано 3 из 10 · заявок 2',
    );
  });

  it('без лимита нет «из M»', () => {
    expect(formatBookedCount({ participantsCount: 3, maxParticipants: null, pendingCount: 1 })).toBe(
      'записано 3 · заявок 1',
    );
  });

  it('без заявок нет хвоста', () => {
    expect(formatBookedCount({ participantsCount: 0, maxParticipants: 8, pendingCount: 0 })).toBe('записано 0 из 8');
  });
});

describe('splitUpcomingPast', () => {
  const now = new Date('2026-10-20T00:00:00Z');
  const ev = (id: number, startsAt: string, status: 'published' | 'cancelled' = 'published') => ({
    id,
    status,
    startsAt,
    endsAt: null,
  });

  it('предстоящие по возрастанию, прошедшие по убыванию, отменённые — в прошедших', () => {
    const { upcoming, past } = splitUpcomingPast(
      [
        ev(1, '2026-10-25T10:00:00Z'),
        ev(2, '2026-10-10T10:00:00Z'),
        ev(3, '2026-10-22T10:00:00Z'),
        ev(4, '2026-10-15T10:00:00Z'),
        ev(5, '2026-10-30T10:00:00Z', 'cancelled'),
      ],
      now,
    );
    expect(upcoming.map((e) => e.id)).toEqual([3, 1]);
    expect(past.map((e) => e.id)).toEqual([5, 4, 2]);
  });

  it('isUpcomingEvent учитывает статус', () => {
    expect(isUpcomingEvent(ev(1, '2026-10-25T10:00:00Z'), now)).toBe(true);
    expect(isUpcomingEvent(ev(1, '2026-10-25T10:00:00Z', 'cancelled'), now)).toBe(false);
  });
});
