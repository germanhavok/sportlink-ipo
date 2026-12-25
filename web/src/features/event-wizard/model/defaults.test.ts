import type { IActivityFormat, IRegistrationMode } from '@/entities/event';
import { describe, expect, it } from 'vitest';
import {
  applySoftDefaults,
  applyTemplate,
  getRegistrationModeByFormat,
  isFieldLocked,
  SOFT_DEFAULTS,
} from './defaults';
import { esports, football, padel } from './fixtures.test-utils';
import { createEventWizardDraft } from './values';

describe('режим записи по формату', () => {
  it.each<[IActivityFormat, IRegistrationMode]>([
    ['open_group', 'free'],
    ['player_game', 'free'],
    ['head_to_head', 'free'],
    ['coached_session', 'application'],
    ['team', 'application'],
  ])('%s → %s', (format, mode) => {
    expect(getRegistrationModeByFormat(format)).toBe(mode);
  });
});

describe('свой вариант вида спорта', () => {
  it('получает мягкие значения без закреплённых полей', () => {
    const draft = applySoftDefaults(createEventWizardDraft(), 'Падел');

    expect(draft.values).toMatchObject({ ...SOFT_DEFAULTS, sportId: null, customSportName: 'Падел' });
    expect(draft.values).toMatchObject({
      format: 'open_group',
      registrationMode: 'free',
      levelMin: null,
      levelMax: null,
      beginnerFriendly: true,
      maxParticipants: null,
      roles: [],
      teamCount: null,
      locationType: 'offline',
      allowLateJoin: false,
    });
    expect(draft.lockedFields).toEqual([]);
    expect(draft.source).toEqual({ kind: 'custom' });
  });

  it('существующий свой вариант выбирается по id, с мягкими значениями и без замков', () => {
    const footballDraft = applyTemplate(createEventWizardDraft(), football);
    const draft = applyTemplate(footballDraft, padel);

    expect(draft.values).toMatchObject({ ...SOFT_DEFAULTS, sportId: 77, customSportName: '' });
    expect(draft.lockedFields).toEqual([]);
    expect(draft.source).toEqual({ kind: 'sport', sportId: 77, sportName: 'Падел', isAdminDefined: false });
  });
});

describe('подстановка шаблона', () => {
  it('пустые поля живого шаблона заменяет мягкими значениями', () => {
    const draft = applyTemplate(createEventWizardDraft(), {
      ...football,
      template: {
        ...football.template!,
        locationType: null,
        allowLateJoin: null,
        beginnerFriendly: null,
      },
    });

    expect(draft.values.locationType).toBe('offline');
    expect(draft.values.allowLateJoin).toBe(false);
    expect(draft.values.beginnerFriendly).toBe(true);
  });

  it('заполняет пустые поля и не перетирает введённые организатором', () => {
    const draft = applyTemplate(createEventWizardDraft({ maxParticipants: 12, equipment: ['Мяч'] }), football);

    expect(draft.values.maxParticipants).toBe(12);
    expect(draft.values.equipment).toEqual(['Мяч']);
    expect(draft.values).toMatchObject({
      sportId: 1,
      format: 'player_game',
      teamCount: 2,
      teamSize: 7,
      durationMinutes: 90,
      roles: [{ code: 'goalkeeper', name: 'Вратарь', capacity: 1 }],
    });
  });

  it('закреплённое поле всегда из шаблона и помечается', () => {
    const draft = applyTemplate(createEventWizardDraft({ minAge: 6 }), football);

    expect(draft.values.minAge).toBe(14);
    expect(isFieldLocked(draft, 'minAge')).toBe(true);
    expect(isFieldLocked(draft, 'maxAge')).toBe(false);
  });

  it('при смене вида спорта заменяет подставленное, сохраняет введённое и снимает замки', () => {
    const footballDraft = applyTemplate(createEventWizardDraft(), football);
    const edited = { ...footballDraft, values: { ...footballDraft.values, conditions: 'Своё поле' } };

    const online = applyTemplate(edited, esports);
    expect(online.values).toMatchObject({
      sportId: 21,
      format: 'team',
      locationType: 'online',
      teamCount: 2,
      teamSize: 5,
      roles: [],
      minAge: null,
      conditions: 'Своё поле',
    });
    expect(online.lockedFields).toEqual(['locationType']);

    const custom = applySoftDefaults(online, 'Падел');
    expect(custom.values).toMatchObject({ sportId: null, locationType: 'offline', conditions: 'Своё поле' });
    expect(custom.lockedFields).toEqual([]);
  });
});
