'use client';

import { create } from 'zustand';
import { applyAccessibilitySettings, DEFAULT_ACCESSIBILITY_SETTINGS, IAccessibilitySettings } from './settings';
import { readAccessibilitySettings, saveAccessibilitySettings } from './storage';

interface IAccessibilityStore {
  settings: IAccessibilitySettings;
  restore: () => void;
  update: (patch: Partial<IAccessibilitySettings>) => void;
  reset: () => void;
}

/** Хранит общий выбор для шапки и футера, синхронизируя изменения с документом и cookie. */
export const useAccessibilityStore = create<IAccessibilityStore>((set, get) => ({
  settings: DEFAULT_ACCESSIBILITY_SETTINGS,
  restore: () => {
    const settings = readAccessibilitySettings();
    applyAccessibilitySettings(settings);
    set({ settings });
  },
  update: (patch) => {
    const settings = { ...get().settings, ...patch };
    applyAccessibilitySettings(settings);
    saveAccessibilitySettings(settings);
    set({ settings });
  },
  reset: () => {
    const settings = { ...DEFAULT_ACCESSIBILITY_SETTINGS };
    applyAccessibilitySettings(settings);
    saveAccessibilitySettings(settings);
    set({ settings });
  },
}));
