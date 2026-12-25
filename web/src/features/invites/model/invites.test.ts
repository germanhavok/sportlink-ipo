import { describe, expect, it } from 'vitest';
import {
  buildCreateInviteRequest,
  buildInviteRegisterPath,
  buildInviteReturnPath,
  getInviteExpiryOptions,
  getInviteView,
  parseInviteReturnPath,
  toExpiresAt,
  type IInvitePreview,
  type IInviteViewer,
} from './invites';

const preview = (extra: Partial<IInvitePreview> = {}): IInvitePreview =>
  ({
    valid: true,
    invalidReason: null,
    label: 'для Ивана',
    event: { id: 7, status: 'published' },
    team: null,
    roleSlot: null,
    ...extra,
  }) as IInvitePreview;

const guest: IInviteViewer = null;
const user: IInviteViewer = { id: 1, role: 'user' };
const organization: IInviteViewer = { id: 2, role: 'organization' };
const admin: IInviteViewer = { id: 3, role: 'admin' };

describe('getInviteView', () => {
  it('валидная ссылка: гость → вход, участник → принять, организация и админ → только участник', () => {
    expect(getInviteView(preview(), guest).kind).toBe('login');
    expect(getInviteView(preview(), user).kind).toBe('accept');
    expect(getInviteView(preview(), organization).kind).toBe('wrong-role');
    expect(getInviteView(preview(), admin).kind).toBe('wrong-role');
  });

  it.each([
    ['Ссылка истекла', 'expired', 'Ссылка истекла'],
    ['Ссылка уже использована', 'exhausted', 'Ссылка уже использована'],
    ['Ссылка отозвана', 'revoked', 'Ссылка отозвана'],
  ])('недействительная «%s» одинаково для любого зрителя', (invalidReason, reason, title) => {
    for (const viewer of [guest, user, organization]) {
      expect(getInviteView(preview({ valid: false, invalidReason }), viewer)).toMatchObject({
        kind: 'invalid',
        reason,
        title,
      });
    }
  });

  it('неизвестная причина показывается как есть и подсказывает следующий шаг', () => {
    const view = getInviteView(preview({ valid: false, invalidReason: 'Мероприятие закончилось' }), user);
    expect(view).toMatchObject({ kind: 'invalid', reason: 'unavailable' });
    expect(view.message).toContain('Мероприятие закончилось');
  });

  it('нет превью — «не найдено», отменённое мероприятие — недоступно', () => {
    expect(getInviteView(null, guest)).toMatchObject({ kind: 'invalid', reason: 'not_found' });
    const cancelled = preview({ event: { id: 7, status: 'cancelled' } as IInvitePreview['event'] });
    expect(getInviteView(cancelled, user)).toMatchObject({ kind: 'invalid', reason: 'event_unavailable' });
  });
});

describe('ссылка возврата', () => {
  it('путь приглашения и регистрация с возвратом', () => {
    expect(buildInviteReturnPath('abc_-9')).toBe('/invite/abc_-9');
    expect(buildInviteRegisterPath('abc_-9')).toBe('/register?type=user&returnTo=%2Finvite%2Fabc_-9');
  });

  it('принимает только путь приглашения', () => {
    expect(parseInviteReturnPath('/invite/abc_-9')).toBe('/invite/abc_-9');
    expect(parseInviteReturnPath(['/invite/abc'])).toBe('/invite/abc');
    for (const bad of [
      '//evil.com',
      'https://evil.com',
      '/invite/',
      '/invite/a/b',
      '/events/1',
      '/invite/a?x=1',
      undefined,
    ]) {
      expect(parseInviteReturnPath(bad)).toBeNull();
    }
  });
});

describe('сроки ссылки', () => {
  const now = new Date('2026-10-20T00:00:00Z');
  const labels = (event: { startsAt: string; endsAt: string | null }, at = now) =>
    getInviteExpiryOptions(event, at).map((option) => option.label);

  it('мероприятие далеко: три срока, неделя — через 7 суток', () => {
    const event = { startsAt: '2026-11-10T10:00:00Z', endsAt: '2026-11-10T12:00:00Z' };
    expect(labels(event)).toEqual(['Сутки', 'Неделя', 'До начала']);
    expect(toExpiresAt('week', event, now)).toBe('2026-10-27T00:00:00.000Z');
    expect(toExpiresAt('start', event, now)).toBe('2026-11-10T10:00:00.000Z');
  });

  it('срок не позже конца мероприятия, совпавшие схлопываются', () => {
    const event = { startsAt: '2026-10-20T10:00:00Z', endsAt: '2026-10-20T12:00:00Z' };
    const options = getInviteExpiryOptions(event, now);
    expect(options.map((option) => option.label)).toEqual(['До окончания', 'До начала']);
    expect(options[0]?.expiresAt).toBe('2026-10-20T12:00:00.000Z');
    expect(options[1]?.isCapped).toBe(false);
  });

  it('прошедшие сроки отбрасываются; после конца — пусто', () => {
    const started = { startsAt: '2026-10-19T10:00:00Z', endsAt: '2026-10-20T12:00:00Z' };
    expect(labels(started)).toEqual(['До окончания']);
    expect(toExpiresAt('start', started, now)).toBeNull();
    expect(labels(started, new Date('2026-10-20T12:00:00Z'))).toEqual([]);
  });
});

describe('запрос создания', () => {
  const now = new Date('2026-10-20T00:00:00Z');
  const event = { startsAt: '2026-11-10T10:00:00Z', endsAt: null };

  it('пустая подпись не отправляется, число использований ограничено', () => {
    expect(buildCreateInviteRequest({ label: '  ', expiry: 'day', maxUses: 1 }, event, now)).toEqual({
      maxUses: 1,
      expiresAt: '2026-10-21T00:00:00.000Z',
    });
    expect(
      buildCreateInviteRequest(
        { label: ' Иван ', teamId: 3, roleSlotId: 4, expiry: 'start', maxUses: 500 },
        event,
        now,
      ),
    ).toEqual({ label: 'Иван', teamId: 3, roleSlotId: 4, maxUses: 100, expiresAt: '2026-11-10T10:00:00.000Z' });
  });

  it('выбранный срок истёк к отправке: ссылка не остаётся без срока', () => {
    const started = { startsAt: '2026-10-20T10:00:00Z', endsAt: '2026-10-20T12:00:00Z' };
    const late = new Date('2026-10-20T11:00:00Z');
    expect(buildCreateInviteRequest({ label: '', expiry: 'start', maxUses: 1 }, started, late).expiresAt).toBe(
      '2026-10-20T12:00:00.000Z',
    );
  });
});
