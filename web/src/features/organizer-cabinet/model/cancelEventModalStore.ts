import { create } from 'zustand';

export interface ICancelEventModalStore {
  /** Только id: название и версию окно берёт из актуальной карточки, иначе после 412 повтор уйдёт с устаревшим `If-Match`. */
  eventId: number | undefined;
  open: (eventId: number) => void;
  close: () => void;
}

export const useCancelEventModalStore = create<ICancelEventModalStore>((set) => ({
  eventId: undefined,
  open: (eventId) => set({ eventId }),
  close: () => set({ eventId: undefined }),
}));
