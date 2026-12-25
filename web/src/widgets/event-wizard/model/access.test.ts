import type { IMe } from '@/shared/api/auth/model/types';
import { describe, expect, it } from 'vitest';
import { areExtraBlocksExpanded, getCreateEventAccess } from './access';

const me = (patch: Partial<IMe>): IMe => ({
  id: 1,
  login: 'ivan',
  name: 'Иван',
  role: 'user',
  createdAt: '2026-10-19T00:00:00.000Z',
  organization: null,
  ...patch,
});

describe('доступ к созданию мероприятия', () => {
  it('ждёт аккаунт, пускает участника и допущенную организацию', () => {
    expect(getCreateEventAccess(undefined, true)).toBe('loading');
    expect(getCreateEventAccess(null, false)).toBe('guest');
    expect(getCreateEventAccess(me({ role: 'user' }), false)).toBe('allowed');
    expect(
      getCreateEventAccess(
        me({
          role: 'organization',
          organization: {
            id: 2,
            name: 'Клуб',
            description: '',
            sports: [],
            city: null,
            contactEmail: null,
            contactPhone: null,
            website: null,
            status: 'approved',
            rejectionReason: null,
            reviewedAt: null,
            createdAt: '2026-10-19T00:00:00.000Z',
            updatedAt: '2026-10-19T00:00:00.000Z',
          },
        }),
        false,
      ),
    ).toBe('allowed');
  });

  it('администратору и недопущенной организации мастер закрыт', () => {
    expect(getCreateEventAccess(me({ role: 'admin' }), false)).toBe('admin');
    expect(getCreateEventAccess(me({ role: 'organization' }), false)).toBe('organization-pending');
    expect(
      getCreateEventAccess(
        me({
          role: 'organization',
          organization: {
            id: 2,
            name: 'Клуб',
            description: '',
            sports: [],
            city: null,
            contactEmail: null,
            contactPhone: null,
            website: null,
            status: 'rejected',
            rejectionReason: 'Нет документов',
            reviewedAt: null,
            createdAt: '2026-10-19T00:00:00.000Z',
            updatedAt: '2026-10-19T00:00:00.000Z',
          },
        }),
        false,
      ),
    ).toBe('organization-rejected');
  });
});

describe('дополнительные блоки', () => {
  it('раскрыты только у организации', () => {
    expect(areExtraBlocksExpanded('user')).toBe(false);
    expect(areExtraBlocksExpanded('organization')).toBe(true);
    expect(areExtraBlocksExpanded('admin')).toBe(false);
  });
});
