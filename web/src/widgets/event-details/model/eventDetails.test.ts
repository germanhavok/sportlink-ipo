import { describe, expect, it } from 'vitest';
import {
  formatEventLevel,
  getEventConditionItems,
  getEventHeaderStatus,
  getPrivateInfoView,
  PRIVATE_INFO_HINT,
} from './eventDetails';

const event = { status: 'published' as const, startsAt: '2026-10-20T10:00:00Z', endsAt: '2026-10-20T12:00:00Z' };
const before = new Date('2026-10-19T10:00:00Z');
const during = new Date('2026-10-20T11:00:00Z');
const after = new Date('2026-10-20T12:00:00Z');

describe('статус в шапке', () => {
  it('до начала показывает состояние записи', () => {
    expect(getEventHeaderStatus({ ...event, joinState: 'open' }, before).text).toBe('Запись открыта');
    expect(getEventHeaderStatus({ ...event, joinState: 'closed' }, before).text).toBe('Запись закрыта');
  });

  it('идущее с поздней записью — можно присоединиться, без неё — запись закрыта', () => {
    expect(getEventHeaderStatus({ ...event, allowLateJoin: true }, during).text).toBe(
      'Уже идёт — можно присоединиться',
    );
    expect(getEventHeaderStatus({ ...event, joinState: 'closed', allowLateJoin: false }, during).text).toBe(
      'Запись закрыта',
    );
  });

  it('прошедшее — «прошло», даже если запись числилась открытой', () => {
    expect(getEventHeaderStatus({ ...event, joinState: 'open' }, after).text).toBe('Мероприятие прошло');
  });

  it('отмена и снятие показывают причину и перекрывают время', () => {
    expect(getEventHeaderStatus({ ...event, status: 'cancelled', cancelReason: 'Дождь' }, after).text).toBe(
      'Мероприятие отменено организатором: Дождь',
    );
    expect(
      getEventHeaderStatus({ ...event, status: 'unpublished', moderationReason: 'Платное участие' }, before).text,
    ).toBe('Снято модератором: Платное участие');
    expect(getEventHeaderStatus({ ...event, status: 'deleted' }, before).text).toBe('Удалено модератором');
  });
});

describe('уровень и условия', () => {
  it('подписывает диапазон, один уровень и отсутствие границ', () => {
    expect(formatEventLevel('intermediate', 'advanced')).toBe('Любитель — Опытный');
    expect(formatEventLevel('beginner', 'beginner')).toBe('Новичок');
    expect(formatEventLevel(null, null)).toBe('Любой уровень');
    expect(formatEventLevel(undefined, undefined)).toBe('Любой уровень');
  });

  it('пропускает пустые условия и собирает заполненные', () => {
    expect(
      getEventConditionItems({ levelMin: null, levelMax: null, equipment: [], prizes: ' ' }).map((i) => i.key),
    ).toEqual(['level']);
    expect(
      getEventConditionItems({
        levelMin: 'intermediate',
        levelMax: 'advanced',
        beginnerFriendly: true,
        minAge: 16,
        maxAge: null,
        equipment: ['Кроссовки', 'Вода'],
        prizes: 'Кубок',
        conditions: 'Взнос не нужен',
      }),
    ).toEqual([
      { key: 'level', label: 'Уровень', value: 'Любитель — Опытный' },
      { key: 'beginnerFriendly', label: 'Новичкам', value: 'Подходит новичкам' },
      { key: 'age', label: 'Возраст', value: 'от 16 лет' },
      { key: 'equipment', label: 'Что взять', value: 'Кроссовки, Вода', list: ['Кроссовки', 'Вода'] },
      { key: 'prizes', label: 'Призы', value: 'Кубок' },
      { key: 'conditions', label: 'Условия', value: 'Взнос не нужен' },
    ]);
  });
});

describe('«Только для участников»', () => {
  it('показывает текст, если сервер его отдал (автор или подтверждённый)', () => {
    expect(getPrivateInfoView({ ...event, privateInfo: ' Код 1234 ' }, after)).toEqual({
      kind: 'shown',
      text: 'Код 1234',
    });
  });

  it('остальным даёт подсказку, пока на мероприятие можно записаться', () => {
    expect(getPrivateInfoView({ ...event, privateInfo: null }, before)).toEqual({
      kind: 'hint',
      text: PRIVATE_INFO_HINT,
    });
    expect(getPrivateInfoView({ ...event, privateInfo: null }, during).kind).toBe('hint');
  });

  it('не обещает доступ тому, у кого он уже есть, даже при пустом тексте', () => {
    const confirmed = { ...event, privateInfo: null, myParticipation: { status: 'confirmed' as const } };
    expect(getPrivateInfoView(confirmed, before)).toEqual({ kind: 'none' });
    const own = { ...event, privateInfo: null, organizer: { id: 7, name: 'Автор' } };
    expect(getPrivateInfoView(own, before, 7)).toEqual({ kind: 'none' });
    expect(getPrivateInfoView(own, before, 8).kind).toBe('hint');
    expect(getPrivateInfoView(own, before).kind).toBe('hint');
    expect(
      getPrivateInfoView({ ...event, privateInfo: null, myParticipation: { status: 'pending' as const } }, before).kind,
    ).toBe('hint');
  });

  it('не обещает доступ к прошедшему, отменённому и снятому', () => {
    expect(getPrivateInfoView({ ...event, privateInfo: null }, after)).toEqual({ kind: 'none' });
    expect(getPrivateInfoView({ ...event, status: 'cancelled', privateInfo: null }, before).kind).toBe('none');
    expect(getPrivateInfoView({ ...event, status: 'unpublished' }, before).kind).toBe('none');
    expect(getPrivateInfoView({ ...event, status: 'deleted' }, before).kind).toBe('none');
  });
});
