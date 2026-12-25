import { describe, expect, it } from 'vitest';
import { addEquipmentItem, createCustomRoleCode, getBlockForField, getEquipmentOptions } from './blocks';
import { getFormatChangePatch } from './defaults';

describe('блоки настроек мастера', () => {
  it('поле из ответа сервера относится к своему блоку, поля шагов — ни к какому', () => {
    expect(getBlockForField('roles.0.name')).toBe('composition');
    expect(getBlockForField('applicationQuestion')).toBe('registration');
    expect(getBlockForField('startsAt')).toBeNull();
  });

  it('смена формата убирает то, что формат не допускает', () => {
    const values = { minParticipants: 10, maxParticipants: 14, teamCount: 2, teamSize: 7 };

    expect(getFormatChangePatch(values, 'team')).toEqual({ minParticipants: null, maxParticipants: null });
    expect(getFormatChangePatch(values, 'open_group')).toEqual({ teamCount: null, teamSize: null });
    expect(getFormatChangePatch(values, 'player_game')).toEqual({});
  });

  it('своя роль получает свободный латинский код', () => {
    expect(createCustomRoleCode([{ code: 'goalkeeper' }, { code: 'role_1' }])).toBe('role_2');
  });

  it('«Что взять»: свой пункт без повторов, варианты шаблона остаются доступны', () => {
    expect(addEquipmentItem(['Бутсы'], '  бутсы ')).toEqual(['Бутсы']);
    expect(addEquipmentItem(['Бутсы'], ' Мяч  для   игры ')).toEqual(['Бутсы', 'Мяч для игры']);
    expect(getEquipmentOptions(['Бутсы', 'Форма'], ['Мяч'])).toEqual(['Бутсы', 'Форма', 'Мяч']);
  });
});
