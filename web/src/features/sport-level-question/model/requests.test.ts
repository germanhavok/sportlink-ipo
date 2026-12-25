import { describe, expect, it } from 'vitest';
import { buildSportLevelBody, getInitialRoleCodes, getStepAfterLevel } from './requests';

const templateRoles = ['goalkeeper', 'defender', 'forward'];

describe('ответ на вопрос уровня', () => {
  it('спрашиваем роли шаблона, только если роль ещё не выбрана при записи', () => {
    expect(getStepAfterLevel([])).toBe('save');
    expect(getStepAfterLevel(templateRoles)).toBe('roles');
    expect(getStepAfterLevel(templateRoles, true)).toBe('save');
    expect(getStepAfterLevel([], true)).toBe('save');
  });

  it('шаг ролей пропущен или его не было — сохранённые роли уходят как были', () => {
    expect(buildSportLevelBody({ level: 'beginner', selectedRoleCodes: null }, ['defender', 'legacy'], [])).toEqual({
      level: 'beginner',
      roleCodes: ['defender', 'legacy'],
    });
    expect(buildSportLevelBody({ level: 'advanced', selectedRoleCodes: null }, [], templateRoles)).toEqual({
      level: 'advanced',
      roleCodes: [],
    });
  });

  it('роли выбраны — заменяют роли шаблона, роли вне шаблона не теряются', () => {
    expect(
      buildSportLevelBody(
        { level: 'intermediate', selectedRoleCodes: ['forward'] },
        ['defender', 'legacy'],
        templateRoles,
      ),
    ).toEqual({ level: 'intermediate', roleCodes: ['legacy', 'forward'] });
  });

  it('на шаге ролей отмечены уже сохранённые роли шаблона', () => {
    expect(getInitialRoleCodes(['defender', 'legacy'], templateRoles)).toEqual(['defender']);
  });
});
