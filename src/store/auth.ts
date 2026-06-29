import { create } from "zustand";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import type { Profile } from "@/types";

interface AuthStore {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  initialized: boolean;
  init: () => Promise<void>;
  loadProfile: (userId: string) => Promise<void>;
  setProfile: (p: Profile | null) => void;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthStore>((set, get) => ({
  user: null,
  session: null,
  profile: null,
  loading: true,
  initialized: false,

  init: async () => {
    if (get().initialized) return;
    set({ initialized: true });

    const {
      data: { session },
    } = await supabase.auth.getSession();
    set({ session, user: session?.user ?? null });
    if (session?.user) await get().loadProfile(session.user.id);
    set({ loading: false });

    supabase.auth.onAuthStateChange(async (_event, newSession) => {
      set({ session: newSession, user: newSession?.user ?? null });
      if (newSession?.user) {
        await get().loadProfile(newSession.user.id);
      } else {
        set({ profile: null });
      }
    });
  },

  loadProfile: async (userId) => {
    const { data } = await supabase
      .from("users")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    set({ profile: data ? (data as Profile) : null });
  },

  setProfile: (p) => set({ profile: p }),

  signOut: async () => {
    await supabase.auth.signOut();
    set({ user: null, session: null, profile: null });
  },
}));
