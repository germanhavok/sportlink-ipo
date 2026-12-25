import { Star } from '@gravity-ui/icons';
import { describe, expect, it } from 'vitest';
import { getStatusBadgeIcon, IStatusBadgeTone, STATUS_BADGE_ICONS } from './statusBadgeTone';

const TONES: IStatusBadgeTone[] = ['success', 'warning', 'danger', 'neutral', 'info'];

describe('getStatusBadgeIcon', () => {
  it('у каждого оттенка своя иконка — статусы различимы без цвета', () => {
    const icons = TONES.map((tone) => getStatusBadgeIcon(tone));

    expect(icons.every(Boolean)).toBe(true);
    expect(new Set(icons).size).toBe(TONES.length);
    expect(getStatusBadgeIcon('success')).toBe(STATUS_BADGE_ICONS.success);
  });

  it('своя иконка заменяет иконку по оттенку', () => {
    expect(getStatusBadgeIcon('danger', Star)).toBe(Star);
  });
});
