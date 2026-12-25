import { create } from 'zustand';

export interface INotificationsBellStore {
  userId: number | null;
  open: (userId: number) => void;
  close: () => void;
}

export const useNotificationsBellStore = create<INotificationsBellStore>((set) => ({
  userId: null,
  open: (userId) => set({ userId }),
  close: () => set({ userId: null }),
}));
