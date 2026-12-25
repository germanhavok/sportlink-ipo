import { describe, expect, it } from 'vitest';
import { applySoftDefaults, applyTemplate } from './defaults';
import { esports, filledValues, football, padel } from './fixtures.test-utils';
import { ONLINE_LOCATION, toCreateEventDto } from './mappers';
import { createEventWizardDraft } from './values';

const footballDraft = () => applyTemplate(createEventWizardDraft(filledValues({ sportId: null })), football);

describe('перевод мастера в CreateEventDto', () => {
  it('сохраняет выбранную адаптацию при смене шаблона и отправляет одиночный id', () => {
    const draft = applyTemplate(createEventWizardDraft(filledValues({ specialGroupId: 6 })), football);
    expect(draft.values.specialGroupId).toBe(6);
    expect(toCreateEventDto(draft).specialGroupId).toBe(6);
  });

  it('не отправляет закреплённые поля и цену, считает окончание по длительности', () => {
    const dto = toCreateEventDto(footballDraft());

    expect(dto).not.toHaveProperty('minAge');
    expect(dto).not.toHaveProperty('priceMinor');
    expect(dto).not.toHaveProperty('currency');
    expect(dto).toMatchObject({
      sportId: 1,
      format: 'player_game',
      registrationMode: 'free',
      startsAt: '2026-10-25T07:00:00.000Z',
      endsAt: '2026-10-25T08:30:00.000Z',
      locationType: 'offline',
      location: 'Москва, Лужники',
      latitude: 55.715765,
      longitude: 37.553634,
      teamCount: 2,
      teamSize: 7,
      roles: [{ code: 'goalkeeper', name: 'Вратарь', defaultCount: 1 }],
    });
    expect(dto).not.toHaveProperty('customSportName');
  });

  it('очищенное организатором поле шаблона уходит явно, пустые строки — не уходят', () => {
    const draft = footballDraft();
    const dto = toCreateEventDto({
      ...draft,
      values: { ...draft.values, maxParticipants: null, equipment: [], conditions: '  ', prizes: ' ' },
    });

    expect(dto.maxParticipants).toBeNull();
    expect(dto.equipment).toEqual([]);
    expect(dto.conditions).toBe('');
    expect(dto).not.toHaveProperty('prizes');
    expect(dto).not.toHaveProperty('hostName');
    expect(dto).not.toHaveProperty('privateInfo');
  });

  it('онлайн: без адреса и координат, тип места закреплён — не отправляется', () => {
    const draft = applyTemplate(
      createEventWizardDraft(filledValues({ onlineLink: ' discord.gg/abc ', latitude: null, longitude: null })),
      esports,
    );
    const dto = toCreateEventDto(draft);

    expect(dto).not.toHaveProperty('locationType');
    expect(dto).not.toHaveProperty('latitude');
    expect(dto).toMatchObject({
      location: ONLINE_LOCATION,
      onlinePlatform: 'Discord',
      privateInfo: 'https://discord.gg/abc',
    });
  });

  it('свой вариант уходит как customSportName с мягкими значениями', () => {
    const draft = applySoftDefaults(createEventWizardDraft(filledValues({ sportId: null })), '  Падел   ');
    const dto = toCreateEventDto(draft);

    expect(dto).toMatchObject({ customSportName: 'Падел', format: 'open_group', registrationMode: 'free' });
    expect(dto).not.toHaveProperty('sportId');
    expect(dto).not.toHaveProperty('roles');
    expect(dto).not.toHaveProperty('applicationQuestion');
  });

  it('даты уходят в формате контракта — с секундами, в UTC', () => {
    const draft = createEventWizardDraft(
      filledValues({ startsAt: '2026-10-25T10:00+03:00', durationMinutes: null, endsAt: '2026-10-25T12:30+03:00' }),
    );

    expect(toCreateEventDto(draft)).toMatchObject({
      startsAt: '2026-10-25T07:00:00.000Z',
      endsAt: '2026-10-25T09:30:00.000Z',
    });
  });

  it('существующий свой вариант уходит как sportId', () => {
    const dto = toCreateEventDto(applyTemplate(createEventWizardDraft(filledValues({ sportId: null })), padel));

    expect(dto).toMatchObject({ sportId: 77, format: 'open_group', registrationMode: 'free' });
    expect(dto).not.toHaveProperty('customSportName');
  });
});
