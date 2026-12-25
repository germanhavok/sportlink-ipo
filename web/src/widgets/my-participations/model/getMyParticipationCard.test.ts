import type { IEventStatus, IParticipationStatus } from '@/entities/event';
import type { IMyParticipation } from '@/shared/api/participations/model/types';
import { describe, expect, it } from 'vitest';
import { getMyParticipationCard } from './getMyParticipationCard';

const now = new Date('2026-10-20T12:00:00Z');

type IEventOverrides = Partial<IMyParticipation['event']>;

const makeItem = (
  participation: { status?: IParticipationStatus; decisionReason?: string | null } = {},
  event: IEventOverrides = {},
): IMyParticipation =>
  ({
    id: 7,
    eventId: 42,
    rating: null,
    status: participation.status ?? 'confirmed',
    decisionReason: participation.decisionReason ?? null,
    event: {
      id: 42,
      title: 'Вечерний волейбол',
      sport: { id: 1, name: 'Волейбол', isAdminDefined: true },
      status: 'published',
      locationType: 'offline',
      location: 'Парк Горького',
      onlinePlatform: null,
      cancelReason: null,
      moderationReason: null,
      startsAt: '2026-10-25T16:00:00Z',
      endsAt: '2026-10-25T18:00:00Z',
      ...event,
    },
  }) as IMyParticipation;

describe('getMyParticipationCard', () => {
  it('сохраняет независимые отметки для карточки моих записей', () => {
    const item = makeItem();
    for (const firstTime of [false, true]) {
      for (const meetRequest of [false, true]) {
        expect(getMyParticipationCard({ ...item, firstTime, meetRequest }, now)).toMatchObject({
          firstTime,
          meetRequest,
        });
      }
    }
  });

  it('переносит идентификаторы, название, вид спорта и время', () => {
    expect(getMyParticipationCard(makeItem(), now)).toMatchObject({
      participationId: 7,
      eventId: 42,
      title: 'Вечерний волейбол',
      sportName: 'Волейбол',
      startsAt: '2026-10-25T16:00:00Z',
      endsAt: '2026-10-25T18:00:00Z',
    });
  });

  it.each<[IParticipationStatus, string]>([
    ['confirmed', 'Вы записаны'],
    ['pending', 'Заявка на рассмотрении'],
    ['rejected', 'Заявка отклонена'],
    ['removed', 'Организатор исключил вас'],
    ['cancelled', 'Запись отменена'],
    ['waitlisted', 'В листе ожидания'],
  ])('подписывает запись со статусом %s без причины', (status, text) => {
    expect(getMyParticipationCard(makeItem({ status }), now).participationStatus.text).toBe(text);
  });

  it.each<[IParticipationStatus, string]>([
    ['rejected', 'Заявка отклонена: Нет мест в составе'],
    ['removed', 'Организатор исключил вас: Нарушение правил'],
  ])('добавляет причину к статусу %s', (status, text) => {
    const reason = status === 'rejected' ? 'Нет мест в составе' : 'Нарушение правил';
    expect(getMyParticipationCard(makeItem({ status, decisionReason: reason }), now).participationStatus.text).toBe(
      text,
    );
  });

  it.each(['rejected', 'removed'] as const)('не оставляет «: » у %s с пустой причиной', (status) => {
    for (const decisionReason of [null, '   ']) {
      expect(getMyParticipationCard(makeItem({ status, decisionReason }), now).participationStatus.text).not.toContain(
        ': ',
      );
    }
  });

  it('не показывает причину у записи, для которой она не предусмотрена', () => {
    const card = getMyParticipationCard(makeItem({ status: 'confirmed', decisionReason: 'лишнее' }), now);
    expect(card.participationStatus.text).toBe('Вы записаны');
  });

  it('опубликованное мероприятие без плашки и со ссылкой', () => {
    const card = getMyParticipationCard(makeItem(), now);
    expect(card.eventBanner).toBeNull();
    expect(card.isEventLinkActive).toBe(true);
  });

  it.each<[IEventStatus, IEventOverrides, string, boolean]>([
    ['cancelled', { cancelReason: 'Дождь' }, 'Мероприятие отменено организатором: Дождь', true],
    ['cancelled', { cancelReason: null }, 'Мероприятие отменено организатором', true],
    ['unpublished', { moderationReason: 'Жалоба' }, 'Снято модератором: Жалоба', false],
    ['unpublished', { moderationReason: null }, 'Снято модератором', false],
    ['deleted', { moderationReason: 'Спам' }, 'Удалено модератором: Спам', false],
    ['deleted', { moderationReason: '  ' }, 'Удалено модератором', false],
  ])('мероприятие %s: плашка «%s» и ссылка активна = %s', (status, overrides, text, linkActive) => {
    const card = getMyParticipationCard(makeItem({}, { status, ...overrides }), now);
    expect(card.eventBanner?.text).toBe(text);
    expect(card.eventBanner?.text.includes(': ')).toBe(text.includes(': '));
    expect(card.isEventLinkActive).toBe(linkActive);
  });

  it('офлайн-место берёт из адреса мероприятия', () => {
    expect(getMyParticipationCard(makeItem(), now).placeText).toBe('Парк Горького');
  });

  it.each<[string | null, string]>([
    ['Zoom', 'Онлайн · Zoom'],
    [null, 'Онлайн'],
    ['  ', 'Онлайн'],
  ])('онлайн-место с платформой %j даёт «%s»', (onlinePlatform, text) => {
    const card = getMyParticipationCard(makeItem({}, { locationType: 'online', onlinePlatform }), now);
    expect(card.placeText).toBe(text);
  });

  it('прошедшим считает мероприятие по окончанию, а без него по началу', () => {
    expect(getMyParticipationCard(makeItem(), now).isPast).toBe(false);
    expect(
      getMyParticipationCard(makeItem({}, { startsAt: '2026-10-20T09:00:00Z', endsAt: '2026-10-20T13:00:00Z' }), now)
        .isPast,
    ).toBe(false);
    expect(
      getMyParticipationCard(makeItem({}, { startsAt: '2026-10-20T09:00:00Z', endsAt: '2026-10-20T11:00:00Z' }), now)
        .isPast,
    ).toBe(true);
    expect(getMyParticipationCard(makeItem({}, { startsAt: '2026-10-20T09:00:00Z', endsAt: null }), now).isPast).toBe(
      true,
    );
  });

  describe('«Понравилось?» (canRate)', () => {
    const past = { startsAt: '2026-10-19T09:00:00Z', endsAt: '2026-10-19T11:00:00Z' };

    it('спрашивает подтверждённого участника прошедшего мероприятия', () => {
      expect(getMyParticipationCard(makeItem({ status: 'confirmed' }, past), now).canRate).toBe(true);
    });

    it('не спрашивает о предстоящем мероприятии', () => {
      expect(getMyParticipationCard(makeItem({ status: 'confirmed' }), now).canRate).toBe(false);
    });

    it.each<IParticipationStatus>(['pending', 'rejected', 'removed', 'cancelled', 'waitlisted'])(
      'не спрашивает при записи со статусом %s',
      (status) => {
        expect(getMyParticipationCard(makeItem({ status }, past), now).canRate).toBe(false);
      },
    );

    it.each<IEventStatus>(['cancelled', 'unpublished', 'deleted'])(
      'не спрашивает о мероприятии со статусом %s',
      (status) => {
        expect(getMyParticipationCard(makeItem({ status: 'confirmed' }, { ...past, status }), now).canRate).toBe(false);
      },
    );
  });
});
