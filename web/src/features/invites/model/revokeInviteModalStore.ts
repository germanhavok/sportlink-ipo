import { create } from 'zustand';
import type { IInvite } from './invites';

export interface IRevokeInviteModalStore {
  /** Ссылка, которую собираются отозвать; `undefined` — окно закрыто. */
  invite: IInvite | undefined;
  open: (invite: IInvite) => void;
  close: () => void;
}

export const useRevokeInviteModalStore = create<IRevokeInviteModalStore>((set) => ({
  invite: undefined,
  open: (invite) => set({ invite }),
  close: () => set({ invite: undefined }),
}));
