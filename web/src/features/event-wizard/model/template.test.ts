import { describe, expect, it } from 'vitest';
import { getBlockIssues, getBlockSummaryRows } from './blocks';
import { buildEventDraftFromTemplate, isFieldLocked } from './defaults';
import { chess, esports, filledValues, football, FORMATS, now, padel, yoga } from './fixtures.test-utils';
import { toCreateEventDto } from './mappers';

const asked = () => filledValues({ sportId: null });
const context = { formats: FORMATS, now };

describe('buildEventDraftFromTemplate', () => {
  it('футбол: две команды по 7, вратарь ×1 в каждой команде', () => {
    const draft = buildEventDraftFromTemplate(football, asked());

    expect(draft.values).toMatchObject({ format: 'player_game', teamCount: 2, teamSize: 7, registrationMode: null });
    expect(getBlockSummaryRows('composition', draft)).toEqual([
      { label: 'Формат', value: 'Игра с составом', locked: false },
      { label: 'Участники', value: 'от 10 до 14 человек' },
      { label: 'Команды', value: '2 команды по 7 человек', locked: false },
      { label: 'Роли', value: 'Вратарь ×1 в каждой команде', locked: false },
    ]);
    expect(getBlockIssues(draft.values, context)).toEqual({});
    expect(toCreateEventDto(draft)).toMatchObject({
      teamCount: 2,
      teamSize: 7,
      roles: [{ code: 'goalkeeper', name: 'Вратарь', defaultCount: 1 }],
    });
  });

  it('шахматы: один на один, без уровня опубликовать нельзя', () => {
    const draft = buildEventDraftFromTemplate(chess, asked());

    expect(draft.values).toMatchObject({ format: 'head_to_head', levelMin: 'intermediate', levelMax: 'advanced' });
    expect(getBlockSummaryRows('levelAge', draft)[0]).toEqual({
      label: 'Уровень',
      value: 'Любитель — Опытный',
      locked: false,
    });
    expect(getBlockIssues({ ...draft.values, levelMin: null }, context)).toEqual({
      levelAge: ['Укажите уровень участников'],
    });
  });

  it('фитнес-йога: можно присоединиться после начала, запись по заявке, нужен ведущий', () => {
    const draft = buildEventDraftFromTemplate(yoga, asked());

    expect(draft.values).toMatchObject({ allowLateJoin: true, registrationMode: 'application' });
    expect(getBlockIssues(draft.values, context)).toEqual({ composition: ['Укажите ведущего или тренера'] });

    const dto = toCreateEventDto({ ...draft, values: { ...draft.values, hostName: 'Анна' } });
    expect(dto).toMatchObject({ allowLateJoin: true, registrationMode: 'application', hostName: 'Анна' });
  });

  it('киберспорт: онлайн закреплён и не уходит в запрос, команды без лимитов участников', () => {
    const draft = buildEventDraftFromTemplate(
      esports,
      filledValues({ sportId: null, onlineLink: 'https://discord.gg/abc' }),
    );

    expect(draft.values).toMatchObject({
      locationType: 'online',
      format: 'team',
      minParticipants: null,
      maxParticipants: null,
      teamCount: 2,
      teamSize: 5,
    });
    expect(isFieldLocked(draft, 'locationType')).toBe(true);

    const dto = toCreateEventDto(draft);
    expect(dto).not.toHaveProperty('locationType');
    expect(dto).toMatchObject({ minParticipants: null, maxParticipants: null, registrationMode: 'application' });
  });

  it('закреплённое поле не уходит в запрос, даже если значение в форме подменили', () => {
    const draft = buildEventDraftFromTemplate(football, asked());
    const dto = toCreateEventDto({ ...draft, values: { ...draft.values, minAge: 6 } });

    expect(isFieldLocked(draft, 'minAge')).toBe(true);
    expect(dto).not.toHaveProperty('minAge');
    expect(getBlockSummaryRows('levelAge', draft)[2]).toEqual({ label: 'Возраст', value: 'от 14 лет', locked: true });
  });

  it('свой вариант — новый или уже указанный — без замков', () => {
    for (const draft of [buildEventDraftFromTemplate('Падел', asked()), buildEventDraftFromTemplate(padel, asked())]) {
      expect(draft.lockedFields).toEqual([]);
      expect(draft.values).toMatchObject({ format: 'open_group', registrationMode: 'free', beginnerFriendly: true });
      expect(getBlockSummaryRows('composition', draft).some((row) => row.locked)).toBe(false);
    }
  });
});
