import schema from '@/shared/api/schema/auth-service.openapi.json';
import { describe, expect, it } from 'vitest';
import {
  EVENT_FORMAT_LABELS,
  EVENT_STATUS_LABELS,
  getEventStatusView,
  getParticipationStatusView,
  JOIN_STATE_LABELS,
  LOCATION_TYPE_LABELS,
  PARTICIPATION_BANNED_TEXT,
  PARTICIPATION_STATUS_LABELS,
  REGISTRATION_MODE_LABELS,
  SKILL_LEVEL_LABELS,
} from './labels';
import type { IEventStatus, IParticipationStatus } from './types';

const dates = { startsAt: '2026-10-20T10:00:00Z', endsAt: '2026-10-20T12:00:00Z' };
const before = new Date('2026-10-19T10:00:00Z');

describe('общие подписи', () => {
  it.each([
    ['ActivityFormat', EVENT_FORMAT_LABELS],
    ['RegistrationMode', REGISTRATION_MODE_LABELS],
    ['EventStatus', EVENT_STATUS_LABELS],
    ['ParticipationStatus', PARTICIPATION_STATUS_LABELS],
    ['SkillLevel', SKILL_LEVEL_LABELS],
    ['LocationType', LOCATION_TYPE_LABELS],
    ['JoinState', JOIN_STATE_LABELS],
  ] as const)('покрывает все значения %s из схемы генерации', (name, labels) => {
    expect(Object.keys(labels).sort()).toEqual([...schema.components.schemas[name].enum].sort());
    expect(Object.values(labels).every((text) => text.trim().length > 0)).toBe(true);
  });
});

describe('статус мероприятия', () => {
  it.each(Object.keys(EVENT_STATUS_LABELS) as IEventStatus[])('описывает %s', (status) => {
    const view = getEventStatusView({ ...dates, status }, before);
    expect(view.text).toBe(EVENT_STATUS_LABELS[status]);
    expect(view.icon).toBeDefined();
    expect(view.tone).toBe(status === 'published' ? 'success' : status === 'cancelled' ? 'warning' : 'danger');
  });

  it('показывает причину модерации даже после окончания', () => {
    expect(
      getEventStatusView(
        { ...dates, status: 'unpublished', moderationReason: '  Платное участие  ' },
        new Date('2026-10-21'),
      ).text,
    ).toBe('Снято модератором: Платное участие');
    expect(getEventStatusView({ ...dates, status: 'cancelled', cancelReason: 'Дождь' }, before).text).toBe(
      'Мероприятие отменено организатором: Дождь',
    );
  });

  it('учитывает окончание и позднюю запись, включая границу окончания', () => {
    const event = { ...dates, status: 'published' as const, joinState: 'started_late_join_open' as const };
    expect(getEventStatusView(event, new Date('2026-10-20T11:00:00Z')).text).toBe(
      JOIN_STATE_LABELS.started_late_join_open,
    );
    expect(getEventStatusView(event, new Date(dates.endsAt)).text).toBe('Мероприятие прошло');
    expect(getEventStatusView({ ...event, endsAt: null }, new Date(dates.startsAt)).text).toBe('Мероприятие прошло');
  });
});

describe('статус записи', () => {
  it.each(Object.keys(PARTICIPATION_STATUS_LABELS) as IParticipationStatus[])('описывает %s', (status) => {
    expect(getParticipationStatusView({ status }).text).toBe(PARTICIPATION_STATUS_LABELS[status]);
  });

  it('показывает причину только для отказа и исключения; бан имеет приоритет', () => {
    expect(getParticipationStatusView({ status: 'rejected', decisionReason: '  Нужен опыт  ' }).text).toBe(
      'Заявка отклонена: Нужен опыт',
    );
    expect(getParticipationStatusView({ status: 'removed', decisionReason: 'Нарушение правил' }).text).toBe(
      'Организатор исключил вас: Нарушение правил',
    );
    expect(getParticipationStatusView({ status: 'confirmed', decisionReason: 'Старая причина' }).text).toBe(
      'Вы записаны',
    );
    expect(getParticipationStatusView({ status: 'confirmed' }, true).text).toBe(PARTICIPATION_BANNED_TEXT);
  });
});
