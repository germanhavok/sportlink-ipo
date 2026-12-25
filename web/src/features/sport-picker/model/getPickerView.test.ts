import { describe, expect, it } from 'vitest';
import { getPickerView } from './getPickerView';
import type { IPickerSport } from './types';

const football: IPickerSport = { id: 1, name: 'Футбол' };
const padel: IPickerSport = { id: 9, name: 'Падел' };

describe('getPickerView', () => {
  it('пустой ввод показывает плитки и не предлагает свой вариант', () => {
    expect(getPickerView('', [], [])).toEqual({
      mode: 'tiles',
      suggestions: [],
      alreadyUsed: [],
      customName: null,
    });
  });

  it('ввод из пробелов не показывает «Указать своё»', () => {
    const view = getPickerView('   \t  ', [], [football]);

    expect(view.mode).toBe('tiles');
    expect(view.customName).toBeNull();
    expect(view.suggestions).toEqual([]);
  });

  it('совпадения справочника показывает списком, без своего варианта', () => {
    const view = getPickerView('фут', [football], [], [padel]);

    expect(view.mode).toBe('matches');
    expect(view.customName).toBeNull();
    expect(view.alreadyUsed).toEqual([]);
    expect(view.suggestions).toEqual([]);
  });

  it('без совпадений показывает подсказки и «Указать своё»', () => {
    const view = getPickerView('  футбик  ', [], [football, football, football, football, football, football]);

    expect(view.mode).toBe('empty');
    expect(view.suggestions).toHaveLength(5);
    expect(view.customName).toBe('футбик');
    expect(view.alreadyUsed).toEqual([]);
  });

  it('совпадение с существующим своим вариантом показывает «Уже указывали» и прячет «Указать своё»', () => {
    const view = getPickerView('ПАДЕЛ', [], [football], [padel]);

    expect(view.mode).toBe('empty');
    expect(view.alreadyUsed).toEqual([padel]);
    expect(view.suggestions).toEqual([football]);
    expect(view.customName).toBeNull();
  });

  it('слишком короткое название не предлагает «Указать своё»', () => {
    expect(getPickerView('я', [], []).customName).toBeNull();
  });
});
