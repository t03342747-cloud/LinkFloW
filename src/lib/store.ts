import { create } from 'zustand';
import { db_api, type User } from './db';

interface Toast {
  id: number;
  title: string;
  body?: string;
  kind: 'coin' | 'info' | 'error';
}

interface UIState {
  toasts: Toast[];
  pushToast: (t: Omit<Toast, 'id'>) => void;
  removeToast: (id: number) => void;
}

export const useUI = create<UIState>((set) => ({
  toasts: [],
  pushToast: (t) => set((s) => ({ toasts: [...s.toasts, { ...t, id: Date.now() + Math.random() }] })),
  removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

interface SessionState {
  profile: User | null;
  setProfile: (p: User | null) => void;
  refreshProfile: () => void;
}

export const useSession = create<SessionState>((set) => ({
  profile: db_api.currentUser(),
  setProfile: (p) => {
    set({ profile: p });
    db_api.setCurrent(p ? p.id : null);
    if (p) window.dispatchEvent(new CustomEvent('linkflow_db_changed'));
  },
  refreshProfile: () => {
    const fresh = db_api.currentUser();
    if (fresh) set({ profile: fresh });
  },
}));
