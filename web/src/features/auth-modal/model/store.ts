import { create } from 'zustand';

const isInternalReturnPath = (value: string) =>
  value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') && !value.includes('://');

export interface IAuthModalStore {
  isOpen: boolean;
  returnTo: string | null;
  open: () => void;
  openWithReturn: (returnTo: string) => void;
  close: () => void;
}

/**
 * Состояние окна входа. `openWithReturn` запоминает внутренний путь, куда перейти после входа.
 * Чужой адрес не сохраняется. `open` адрес возврата сбрасывает, чтобы его можно было передать в `onPress`.
 */
export const useAuthModalStore = create<IAuthModalStore>((set) => ({
  isOpen: false,
  returnTo: null,
  open: () => set({ isOpen: true, returnTo: null }),
  openWithReturn: (returnTo) =>
    set({
      isOpen: true,
      returnTo: isInternalReturnPath(returnTo) ? returnTo : null,
    }),
  close: () => set({ isOpen: false, returnTo: null }),
}));
