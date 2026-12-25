import { describe, expect, it } from 'vitest';
import { resolveSummaryBlockMode } from './resolveSummaryBlockMode';

describe('resolveSummaryBlockMode', () => {
  it('закреплённый блок не даёт изменить даже при onEdit и дочернем контенте', () => {
    expect(resolveSummaryBlockMode({ locked: true, hasOnEdit: true, hasChildren: true })).toBe('locked');
  });

  it('onEdit важнее раскрытия', () => {
    expect(resolveSummaryBlockMode({ hasOnEdit: true, hasChildren: true })).toBe('callback');
  });

  it('раскрывает дочерний контент, если onEdit нет', () => {
    expect(resolveSummaryBlockMode({ hasOnEdit: false, hasChildren: true })).toBe('disclosure');
  });

  it('без onEdit и контента кнопки нет', () => {
    expect(resolveSummaryBlockMode({ hasOnEdit: false, hasChildren: false })).toBe('static');
  });
});
