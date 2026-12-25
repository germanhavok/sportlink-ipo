import type { IProfile } from '@/shared/api/profile/model/types';
import { localToMoscowWeeklyRanges } from '@/shared/lib/weekly-time';
import { describe, expect, it } from 'vitest';
import { createFirstVisitDraft } from './draft';
import {
  createProfileQuizDraft,
  getProfileMatchingAnswers,
  getProfileQuizSteps,
  getQuizGreeting,
  resolveQuizPanelView,
} from './panelState';

const completeProfile = (): IProfile => ({
  preferredSpecialGroupIds: [],
  isPublic: false,
  searchRadiusKm: 5,
  preferredTimeRanges: [{ from: 1020, to: 1380 }],
  onboardingCompleted: true,
  eventReminder24hEnabled: true,
  eventReminder1hEnabled: true,
  onboardingCompletedAt: '2026-10-01T10:00:00Z',
  interests: [{ sport: { id: 1, name: 'Бег' }, level: 'beginner', roleCodes: [] }],
  missingSteps: [],
  completeness: 100,
});

describe('Состояние панели квиза', () => {
  it('гость видит приглашение в квиз', () => {
    expect(resolveQuizPanelView(null)).toBe('guest');
    expect(getQuizGreeting(null)).toBe('Здравствуйте!');
  });

  it('вошедший с пройденным квизом видит превью «Для вас»', () => {
    expect(resolveQuizPanelView({ role: 'user' }, completeProfile())).toBe('for-you');
    expect(getQuizGreeting({ role: 'user', name: '  Анна Петрова ' })).toBe('Здравствуйте, Анна!');
  });

  it('вошедший с неполным профилем видит квиз, пока профиль не загружен — ожидание', () => {
    expect(resolveQuizPanelView({ role: 'user' })).toBe('profile-loading');
    expect(resolveQuizPanelView({ role: 'user' }, { ...completeProfile(), missingSteps: ['times'] })).toBe(
      'fill-profile',
    );
    expect(resolveQuizPanelView({ role: 'user' }, { ...completeProfile(), onboardingCompleted: false })).toBe(
      'fill-profile',
    );
    expect(
      resolveQuizPanelView(
        { role: 'user' },
        { ...completeProfile(), interests: [{ sport: { id: 1, name: 'Бег' }, level: null, roleCodes: [] }] },
      ),
    ).toBe('fill-profile');
  });

  it('организации и администратору квиз не показывается', () => {
    expect(resolveQuizPanelView({ role: 'organization' }, completeProfile())).toBe('organization');
    expect(resolveQuizPanelView({ role: 'admin' })).toBe('admin');
    expect(getQuizGreeting({ role: 'organization', name: 'Клуб' })).toBe('Дела организации');
  });
});

describe('Квиз для неполного профиля', () => {
  it('спрашивает только недостающее; с новыми видами спорта — и уровень', () => {
    expect(getProfileQuizSteps({ missingSteps: ['radius', 'times'] })).toEqual(['times', 'radius']);
    expect(getProfileQuizSteps({ missingSteps: ['sports'] })).toEqual(['sports', 'level']);
    expect(getProfileQuizSteps({ missingSteps: [] })).toEqual(['sports', 'times', 'radius', 'level']);
  });

  it('для вопроса только об уровне берёт интересы профиля без уровня', () => {
    const profile = {
      ...completeProfile(),
      interests: [
        { sport: { id: 1, name: 'Бег' }, level: 'beginner' as const, roleCodes: [] },
        { sport: { id: 2, name: 'Теннис' }, level: null, roleCodes: [] },
      ],
    };

    expect(createProfileQuizDraft(7, profile, ['level']).sportIds).toEqual([2]);
    expect(createProfileQuizDraft(7, profile, ['sports', 'level']).sportIds).toEqual([]);
  });

  it('подбор берёт заданные вопросы из ответов, пропущенные — из профиля', () => {
    const draft = { ...createFirstVisitDraft(7), timePresets: ['weekday_morning' as const], levels: {} };

    expect(getProfileMatchingAnswers(completeProfile(), draft, ['times'])).toEqual({
      sportIds: [1],
      levels: { 1: 'beginner' },
      preferredTimeRanges: localToMoscowWeeklyRanges([
        { from: 360, to: 720 },
        { from: 1800, to: 2160 },
        { from: 3240, to: 3600 },
        { from: 4680, to: 5040 },
        { from: 6120, to: 6480 },
      ]),
      radiusKm: 5,
    });
  });
});
