import { create } from 'zustand';
import type { IDuplicateEventSource } from './schedule';

export interface IDuplicateEventStore {
  event: IDuplicateEventSource | undefined;
  open: (event: IDuplicateEventSource) => void;
  close: () => void;
}

export const useDuplicateEventStore = create<IDuplicateEventStore>((set) => ({
  event: undefined,
  open: (event) => set({ event }),
  close: () => set({ event: undefined }),
}));
