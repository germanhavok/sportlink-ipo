import type { IProfile } from '@/shared/api/profile/model/types';
import { describe, expect, it } from 'vitest';
import { shouldAskLevel, type ISportLevelQuestionEvent } from './shouldAskLevel';

const football: ISportLevelQuestionEvent = { sport: { id: 1, name: 'Футбол', isAdminDefined: true } };
const user = { role: 'user' } as const;

const profileWith = (...interests: Partial<IProfile['interests'][number]>[]): Pick<IProfile, 'interests'> => ({
  interests: interests.map((interest) => ({
    sport: { id: 1, name: 'Футбол' },
    level: null,
    roleCodes: [],
    ...interest,
  })),
});

describe('shouldAskLevel — спрашивать ли уровень перед записью', () => {
  it('официальный вид без интереса или с интересом без уровня — спрашиваем', () => {
    expect(shouldAskLevel(football, profileWith(), user)).toBe(true);
    expect(shouldAskLevel(football, profileWith({ level: null, roleCodes: ['goalkeeper'] }), user)).toBe(true);
  });

  it('уровень по этому виду уже указан — не спрашиваем; уровень по другому виду не в счёт', () => {
    expect(shouldAskLevel(football, profileWith({ level: 'beginner' }), user)).toBe(false);
    expect(shouldAskLevel(football, profileWith({ sport: { id: 2, name: 'Теннис' }, level: 'advanced' }), user)).toBe(
      true,
    );
  });

  it('свой вариант вида спорта — не спрашиваем', () => {
    const custom = { sport: { id: 7, name: 'Падел', isAdminDefined: false } };
    expect(shouldAskLevel(custom, profileWith(), user)).toBe(false);
  });

  it('гость, организация и админ — не спрашиваем', () => {
    expect(shouldAskLevel(football, profileWith(), null)).toBe(false);
    expect(shouldAskLevel(football, profileWith(), { role: 'organization' })).toBe(false);
    expect(shouldAskLevel(football, profileWith(), { role: 'admin' })).toBe(false);
  });

  it('профиль не загружен — не спрашиваем', () => {
    expect(shouldAskLevel(football, null, user)).toBe(false);
    expect(shouldAskLevel(football, undefined, user)).toBe(false);
  });
});
