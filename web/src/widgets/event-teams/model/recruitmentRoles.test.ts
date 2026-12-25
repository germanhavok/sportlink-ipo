import { describe, expect, it } from 'vitest';
import { getRecruitmentRoles } from './recruitmentRoles';

describe('роли для набора команды', () => {
  it('предлагает роли регистрации, даже если организатор не задал роли мероприятия', () => {
    const goalkeeper = { code: 'goalkeeper', name: 'Вратарь' };
    expect(getRecruitmentRoles({ roles: [], roleSlots: [], teams: [] }, [goalkeeper])).toEqual([goalkeeper]);
  });

  it('объединяет роли без дублей и отдаёт приоритет названиям слотов мероприятия', () => {
    expect(
      getRecruitmentRoles(
        {
          roles: [{ code: 'goalkeeper', name: 'Голкипер', defaultCount: 1 }],
          roleSlots: [{ id: 1, code: 'goalkeeper', name: 'Вратарь', teamId: 1, capacity: 1, taken: 0 }],
          teams: [],
        },
        [
          { code: 'goalkeeper', name: 'Вратарь из справочника' },
          { code: 'defender', name: 'Защитник' },
        ],
      ),
    ).toEqual([
      { code: 'goalkeeper', name: 'Вратарь' },
      { code: 'defender', name: 'Защитник' },
    ]);
  });

  it('сохраняет объявления и названия ролей при отсутствии или ошибке загрузки справочника', () => {
    const event = {
      roles: [{ code: 'goalkeeper', name: 'Вратарь', defaultCount: 1 }],
      roleSlots: [],
      teams: [{ id: 1, name: 'Север', capacity: 5, taken: 1, captain: null, lookingFor: ['goalkeeper', 'legacy'] }],
    };
    expect(getRecruitmentRoles(event)).toEqual([
      { code: 'goalkeeper', name: 'Вратарь' },
      { code: 'legacy', name: 'legacy' },
    ]);
    expect(getRecruitmentRoles(event, [{ code: 'goalkeeper', name: 'Голкипер' }])).toEqual(getRecruitmentRoles(event));
    expect(getRecruitmentRoles({ roles: [], roleSlots: [], teams: [] })).toEqual([]);
  });
});
