import type { IEvent } from '@/entities/event';
import { createApiError } from '@/shared/api/errors';
import { updateEvent, type IActivityFormatMeta } from '@/shared/api/myEvents';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toCreateEventRequest, toUpdateEventRequest } from './mappers';
import { saveEvent } from './saveEvent';
import { buildEventEditorFormSchema, eventToFormValues } from './schema';
import { fromIsoDateTime, toIsoDateTime, toOptionalInteger } from './transforms';

vi.mock('@/shared/api/client', () => ({ authApiClient: {}, authApiClientNoAuth: {} }));
vi.mock('@/shared/api/myEvents', () => ({ updateEvent: vi.fn() }));
beforeEach(() => vi.resetAllMocks());

const eventFixture = (): IEvent => ({
  id: 7,
  specialGroupId: null,
  specialGroup: null,
  sportId: 1,
  title: 'Тренировка',
  description: 'Встреча в парке',
  location: 'Москва, парк',
  conditions: 'Ракетки с собой',
  format: 'open_group',
  registrationMode: 'free',
  status: 'published',
  version: 3,
  startsAt: '2099-12-01T12:30:17.123Z',
  endsAt: null,
  minParticipants: null,
  maxParticipants: null,
  minAge: null,
  maxAge: null,
  skillLevel: null,
  hostName: null,
  createdAt: '2026-10-19T10:00:00.000Z',
  updatedAt: '2026-10-19T10:00:00.000Z',
  organizer: { id: 1, name: 'Автор' },
  sport: { id: 1, name: 'Бадминтон', isAdminDefined: true },
  organization: null,
  locationType: 'offline',
  latitude: 55.75,
  longitude: 37.62,
  onlinePlatform: null,
  privateInfo: null,
  allowLateJoin: false,
  cancelReason: null,
  cancelledAt: null,
  moderationReason: null,
  moderatedAt: null,
  participantsCount: 0,
  pendingCount: 0,
  spotsLeft: null,
  joinState: 'open',
  levelMin: null,
  levelMax: null,
  beginnerFriendly: true,
  waitlistEnabled: false,
  equipment: [],
  roles: [],
  applicationQuestion: null,
  prizes: null,
  teamCount: null,
  teamSize: null,
  seriesSourceEventId: null,
  teams: [],
  roleSlots: [],
});
const formats: IActivityFormatMeta[] = [
  { format: 'open_group', label: 'Группа', allowedModes: ['free', 'application'], requiredFields: [] },
  {
    format: 'head_to_head',
    label: 'Пара',
    allowedModes: ['free', 'application'],
    requiredFields: ['minParticipants', 'maxParticipants', 'skillLevel'],
  },
  { format: 'team', label: 'Команда', allowedModes: ['application'], requiredFields: [] },
];
const schema = buildEventEditorFormSchema(formats);

describe('критичные правила редактора', () => {
  it('проверяет пропущенное при переводе часов время в поясе ввода', () => {
    const values = {
      ...eventToFormValues(eventFixture()),
      startsAt: '2026-03-29T01:30',
      endsAt: '2026-03-29T02:30',
    };
    expect(buildEventEditorFormSchema(formats, 'Europe/Berlin').safeParse(values).success).toBe(false);
    expect(buildEventEditorFormSchema(formats, 'Europe/Moscow').safeParse(values).success).toBe(true);
    expect(() => toCreateEventRequest(values, 'Europe/Berlin')).toThrow('Проверьте время окончания');
  });
  it('не меняет сохранённые секунды и миллисекунды при правке другого поля', () => {
    const event = eventFixture();
    const values = eventToFormValues(event);
    expect(toIsoDateTime(fromIsoDateTime(event.startsAt))).toBe(event.startsAt);
    expect(toUpdateEventRequest(event, values)).toEqual({});
    expect(toUpdateEventRequest({ ...event, specialGroupId: 6 }, { ...values, specialGroupId: '6' })).toEqual({});
    expect(toUpdateEventRequest({ ...event, specialGroupId: 6 }, values)).toEqual({ specialGroupId: null });
    expect(toUpdateEventRequest(event, { ...values, specialGroupId: '6' })).toEqual({ specialGroupId: 6 });
    expect(toUpdateEventRequest(event, { ...values, title: 'Другое название' })).toEqual({ title: 'Другое название' });
  });
  it('отклоняет отсутствие начала, переполнение int4 и неизвестный формат', () => {
    const values = eventToFormValues(eventFixture());
    for (const patch of [
      { startsAt: '' },
      { maxParticipants: '2147483648' },
      { sportId: '1e2' },
      { format: 'constructor' },
    ]) {
      expect(schema.safeParse({ ...values, ...patch }).success).toBe(false);
    }
    expect(toIsoDateTime('2026-02-30T12:00')).toBeNull();
    expect(toOptionalInteger('1e2')).toBeNaN();
  });
  it('проверяет ограничения формата и оба режима для общей группы', () => {
    const values = eventToFormValues(eventFixture());
    expect(schema.safeParse(values).success).toBe(true);
    expect(schema.safeParse({ ...values, registrationMode: 'application' }).success).toBe(true);
    expect(schema.safeParse({ ...values, format: 'team', registrationMode: 'free' }).success).toBe(false);
    expect(schema.safeParse({ ...values, format: 'team', registrationMode: 'application' }).success).toBe(true);
    expect(
      schema.safeParse({
        ...values,
        format: 'head_to_head',
        minParticipants: '2',
        maxParticipants: '5',
        skillLevel: 'Любитель',
      }).success,
    ).toBe(false);
    expect(
      schema.safeParse({
        ...values,
        format: 'head_to_head',
        minParticipants: '2',
        maxParticipants: '4',
        skillLevel: 'Любитель',
      }).success,
    ).toBe(true);
  });
});

describe('сохранение правок', () => {
  it('отправляет только изменённые поля с версией из загруженной карточки', async () => {
    const event = eventFixture();
    const saved = { ...event, title: 'Новое название', version: 4 };
    vi.mocked(updateEvent).mockResolvedValue(saved);
    const onSaved = vi.fn();
    const result = await saveEvent({ event, values: { ...eventToFormValues(event), title: saved.title }, onSaved });
    expect(updateEvent).toHaveBeenCalledWith(event.id, 3, { title: saved.title });
    expect(onSaved).toHaveBeenCalledWith(saved);
    expect(result).toBe(saved);
  });
  it('не делает пустой PATCH и не повторяет конфликтующую запись', async () => {
    const event = eventFixture();
    await saveEvent({ event, values: eventToFormValues(event), onSaved: vi.fn() });
    expect(updateEvent).not.toHaveBeenCalled();
    const conflict = createApiError(412, { statusCode: 412, message: 'Версия изменилась' });
    vi.mocked(updateEvent).mockRejectedValue(conflict);
    await expect(
      saveEvent({ event, values: { ...eventToFormValues(event), title: 'Правки' }, onSaved: vi.fn() }),
    ).rejects.toBe(conflict);
    expect(updateEvent).toHaveBeenCalledTimes(1);
  });
});
