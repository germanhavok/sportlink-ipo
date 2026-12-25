import { describe, expect, it } from 'vitest';
import { getParticipationView } from './getParticipationView';
import type { IParticipationEvent, IParticipationViewer } from './types';

const NOW = new Date('2026-10-20T12:00:00Z');
const FUTURE = '2026-10-21T10:00:00Z';
const PAST = '2026-10-19T10:00:00Z';

const base: IParticipationEvent = {
  id: 1,
  status: 'published',
  startsAt: FUTURE,
  endsAt: null,
  registrationMode: 'free',
  spotsLeft: 5,
  waitlistEnabled: false,
  organizer: { id: 100 },
};
const user: IParticipationViewer = { id: 1, role: 'user' };
const part = (status: string, extra: object = {}) =>
  ({
    status,
    waitlistPosition: null,
    decisionReason: null,
    ...extra,
  }) as unknown as IParticipationEvent['myParticipation'];

interface ICase {
  name: string;
  event?: Partial<IParticipationEvent>;
  viewer?: IParticipationViewer;
  banned?: boolean;
  state: string;
  primary?: [string, string?];
  secondary?: string;
  description?: string;
}

const cases: ICase[] = [
  { name: 'server ban without a join attempt', event: { isBanned: true }, state: 'banned' },
  {
    name: 'server ban overrides stale participation',
    event: { isBanned: true, myParticipation: part('confirmed') },
    state: 'banned',
  },
  {
    name: 'unbanned participant can rejoin',
    event: { isBanned: false, myParticipation: part('removed') },
    state: 'removed',
    primary: ['join'],
  },
  {
    name: 'cancelled with reason',
    event: { status: 'cancelled', cancelReason: 'Дождь' },
    state: 'event_cancelled',
    description: 'Причина: Дождь',
  },
  {
    name: 'unpublished',
    event: { status: 'unpublished', moderationReason: 'Спам' },
    state: 'event_removed',
    description: 'Причина: Спам',
  },
  { name: 'deleted', event: { status: 'deleted' }, state: 'event_removed' },
  { name: 'past by startsAt, endsAt null', event: { startsAt: PAST }, state: 'event_past' },
  { name: 'startsAt == now, endsAt null is past', event: { startsAt: NOW.toISOString() }, state: 'event_past' },
  {
    name: 'started but endsAt future is not past',
    event: { startsAt: PAST, endsAt: FUTURE, joinState: 'started_late_join_open' },
    state: 'late_join',
    primary: ['join', 'Записаться'],
  },
  { name: 'cancelled beats past', event: { status: 'cancelled', startsAt: PAST }, state: 'event_cancelled' },
  { name: 'guest', viewer: null, state: 'guest', primary: ['login', 'Войти, чтобы записаться'] },
  {
    name: 'author (user role)',
    viewer: { id: 100, role: 'user' },
    state: 'author',
    primary: ['cabinet', 'Открыть в кабинете'],
  },
  {
    name: 'author (other role)',
    viewer: { id: 100, role: 'admin' } as IParticipationViewer,
    state: 'author',
    primary: ['cabinet'],
  },
  {
    name: 'other role',
    viewer: { id: 7, role: 'admin' } as IParticipationViewer,
    state: 'non_participant_role',
    description: '',
  },
  {
    name: 'confirmed before start',
    event: { myParticipation: part('confirmed') },
    state: 'confirmed',
    primary: ['cancel', 'Отменить запись'],
  },
  {
    name: 'confirmed after start: no action',
    event: { startsAt: PAST, endsAt: FUTURE, myParticipation: part('confirmed') },
    state: 'confirmed',
  },
  {
    name: 'confirmed + banned: confirmed wins',
    event: { myParticipation: part('confirmed') },
    banned: true,
    state: 'confirmed',
    primary: ['cancel'],
  },
  {
    name: 'pending',
    event: { myParticipation: part('pending') },
    state: 'pending',
    primary: ['withdraw', 'Отозвать заявку'],
  },
  {
    name: 'pending + banned: pending wins',
    event: { myParticipation: part('pending') },
    banned: true,
    state: 'pending',
    primary: ['withdraw'],
  },
  {
    name: 'waitlisted with position',
    event: { myParticipation: part('waitlisted', { waitlistPosition: 3 }) },
    state: 'waitlisted',
    primary: ['cancel', 'Выйти из листа ожидания'],
    description: 'Ваше место в очереди: 3.',
  },
  {
    name: 'waitlisted without position',
    event: { myParticipation: part('waitlisted') },
    state: 'waitlisted',
    primary: ['cancel'],
    description: '',
  },
  {
    name: 'rejected joinable',
    event: { myParticipation: part('rejected', { decisionReason: 'Не подходит уровень' }) },
    state: 'rejected',
    primary: ['apply', 'Подать снова'],
    description: 'Не подходит уровень',
  },
  { name: 'rejected, full: no action', event: { spotsLeft: 0, myParticipation: part('rejected') }, state: 'rejected' },
  {
    name: 'removed free joinable',
    event: { myParticipation: part('removed', { decisionReason: 'Опоздание' }) },
    state: 'removed',
    primary: ['join', 'Записаться снова'],
    description: 'Опоздание',
  },
  {
    name: 'removed application joinable',
    event: { registrationMode: 'application', myParticipation: part('removed') },
    state: 'removed',
    primary: ['apply', 'Записаться снова'],
  },
  { name: 'removed + banned', event: { myParticipation: part('removed') }, banned: true, state: 'banned' },
  { name: 'removed, not joinable', event: { spotsLeft: 0, myParticipation: part('removed') }, state: 'removed' },
  {
    name: 'cancelled free',
    event: { myParticipation: part('cancelled') },
    state: 'cancelled',
    primary: ['join', 'Записаться снова'],
  },
  {
    name: 'cancelled application',
    event: { registrationMode: 'application', myParticipation: part('cancelled') },
    state: 'cancelled',
    primary: ['apply'],
  },
  {
    name: 'cancelled, registration closed',
    event: { joinState: 'closed', myParticipation: part('cancelled') },
    state: 'cancelled',
  },
  { name: 'banned without participation', banned: true, state: 'banned', description: '' },
  { name: 'started, no late join', event: { startsAt: PAST, endsAt: FUTURE }, state: 'started' },
  { name: 'closed before start', event: { joinState: 'closed' }, state: 'started' },
  { name: 'full, no waitlist', event: { spotsLeft: 0 }, state: 'full' },
  {
    name: 'full with waitlist (free)',
    event: { spotsLeft: 0, waitlistEnabled: true },
    state: 'can_join',
    primary: ['join', 'Встать в лист ожидания'],
  },
  {
    name: 'application is open even when no spots left (takes no place)',
    event: { spotsLeft: 0, registrationMode: 'application' },
    state: 'can_apply',
    primary: ['apply', 'Подать заявку'],
  },
  {
    name: 'pending after start: no withdraw',
    event: { startsAt: PAST, endsAt: FUTURE, allowLateJoin: true, myParticipation: part('pending') },
    state: 'pending',
  },

  {
    name: 'late join free',
    event: { startsAt: PAST, endsAt: FUTURE, joinState: 'started_late_join_open' },
    state: 'late_join',
    primary: ['join'],
  },
  {
    name: 'late join via allowLateJoin',
    event: { startsAt: NOW.toISOString(), endsAt: FUTURE, allowLateJoin: true },
    state: 'late_join',
    primary: ['join'],
  },
  {
    name: 'late join application',
    event: { startsAt: PAST, endsAt: FUTURE, joinState: 'started_late_join_open', registrationMode: 'application' },
    state: 'late_join',
    primary: ['apply', 'Подать заявку'],
  },
  {
    name: 'late join but full, no waitlist',
    event: { startsAt: PAST, endsAt: FUTURE, joinState: 'started_late_join_open', spotsLeft: 0 },
    state: 'full',
  },
  { name: 'free', state: 'can_join', primary: ['join', 'Записаться'] },
  {
    name: 'application',
    event: { registrationMode: 'application' },
    state: 'can_apply',
    primary: ['apply', 'Подать заявку'],
  },
  { name: 'spotsLeft null = unlimited', event: { spotsLeft: null }, state: 'can_join', primary: ['join'] },
  { name: 'last spot', event: { spotsLeft: 1 }, state: 'can_join', primary: ['join'] },
];

describe('getParticipationView', () => {
  it.each(cases)('$name', ({ event, viewer, banned, state, primary, secondary, description }) => {
    const result = getParticipationView({ ...base, ...event }, viewer === undefined ? user : viewer, {
      now: NOW,
      isBanned: banned,
    });
    expect(result.state).toBe(state);
    expect(result.primaryAction?.kind).toBe(primary?.[0]);
    if (primary?.[1]) expect(result.primaryAction?.label).toBe(primary[1]);
    expect(result.secondaryAction?.kind).toBe(secondary);
    if (description !== undefined) expect(result.description).toContain(description);
    if (['event_cancelled', 'event_removed', 'banned', 'full', 'started', 'event_past'].includes(state)) {
      expect(result.primaryAction).toBeUndefined();
    }
  });
});
