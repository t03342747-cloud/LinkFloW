import { create } from 'zustand';
import { supabase } from './supabase';
import type { Profile } from './types';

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

// ------------------------------------------------------------------
// Session (local demo auth via profiles table)
// ------------------------------------------------------------------
interface SessionState {
  profile: Profile | null;
  setProfile: (p: Profile | null) => void;
  refreshProfile: () => Promise<void>;
}

const SESSION_KEY = 'linkflow_session_profile';

function loadLocal(): Profile | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Profile) : null;
  } catch {
    return null;
  }
}

async function fetchProfile(id: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
  if (error) return null;
  return data as Profile;
}

export const useSession = create<SessionState>((set, get) => ({
  profile: loadLocal(),
  setProfile: (p) => {
    set({ profile: p });
    if (p) localStorage.setItem(SESSION_KEY, JSON.stringify(p));
    else localStorage.removeItem(SESSION_KEY);
  },
  refreshProfile: async () => {
    const cur = get().profile;
    if (!cur) return;
    const fresh = await fetchProfile(cur.id);
    if (fresh) {
      set({ profile: fresh });
      localStorage.setItem(SESSION_KEY, JSON.stringify(fresh));
    }
  },
}));
