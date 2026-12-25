import { describe, expect, it } from 'vitest';
import type { ICreatedEvent } from './publishedEvent';
import { getPublishedEventPath } from './publishedEvent';

const createdEvent = (): ICreatedEvent => ({
  id: 42,
  specialGroupId: null,
  specialGroup: null,
  sportId: 1,
  title: 'Футбол в субботу',
  description: 'Играем 7 на 7',
  location: 'Москва, Лужники',
  conditions: '',
  format: 'player_game',
  registrationMode: 'free',
  status: 'published',
  startsAt: '2026-10-25T07:00:00.000Z',
  endsAt: '2026-10-25T08:30:00.000Z',
  minParticipants: 10,
  maxParticipants: 14,
  minAge: 14,
  maxAge: null,
  skillLevel: null,
  hostName: null,
  version: 1,
  createdAt: '2026-10-19T10:00:00.000Z',
  updatedAt: '2026-10-19T10:00:00.000Z',
  organizer: { id: 3, name: 'Автор' },
  sport: { id: 1, name: 'Футбол', isAdminDefined: true },
  organization: null,
  locationType: 'offline',
  latitude: 55.715765,
  longitude: 37.553634,
  onlinePlatform: null,
  privateInfo: null,
  allowLateJoin: false,
  cancelReason: null,
  cancelledAt: null,
  moderationReason: null,
  moderatedAt: null,
  participantsCount: 0,
  pendingCount: 0,
  spotsLeft: 14,
  joinState: 'open',
  levelMin: 'intermediate',
  levelMax: 'advanced',
  beginnerFriendly: false,
  waitlistEnabled: false,
  equipment: ['Бутсы'],
  roles: [{ code: 'goalkeeper', name: 'Вратарь', defaultCount: 1 }],
  applicationQuestion: null,
  prizes: null,
  teamCount: 2,
  teamSize: 7,
  seriesSourceEventId: null,
  teams: [],
  roleSlots: [],
});

describe('ответ POST /events', () => {
  it('ведёт на карточку опубликованного мероприятия по id из EventDto', () => {
    const event = createdEvent();

    expect(event.status).toBe('published');
    expect(event.roles[0]).toEqual({ code: 'goalkeeper', name: 'Вратарь', defaultCount: 1 });
    expect(getPublishedEventPath(event)).toBe('/events/42?published=1');
  });
});
