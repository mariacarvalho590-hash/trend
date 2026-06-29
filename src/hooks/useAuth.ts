import { useAuthStore } from "@/store/auth";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { toast } from "@/store/toast";

export interface SignUpData {
  email: string;
  password: string;
  username: string;
  fullName?: string;
}

export function useAuth() {
  const store = useAuthStore();

  async function signIn(email: string, password: string) {
    if (!isSupabaseConfigured) {
      toast.error("Supabase não configurado", "Preencha o .env.local.");
      throw new Error("Supabase not configured");
    }
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
  }

  async function signUp({ email, password, username, fullName }: SignUpData) {
    if (!isSupabaseConfigured) {
      toast.error("Supabase não configurado", "Preencha o .env.local.");
      throw new Error("Supabase not configured");
    }

    // checa username único
    const { data: existing } = await supabase
      .from("users")
      .select("id")
      .eq("username", username)
      .maybeSingle();
    if (existing) throw new Error("Este nome de usuário já está em uso.");

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username,
          full_name: fullName?.trim() || username,
        },
      },
    });
    if (error) throw error;

    const uid = data.user?.id;
    if (uid) {
      // cria o perfil (também coberto por trigger no SQL, upsert para garantir)
      await (supabase.from("users") as any).upsert(
        {
          user_id: uid,
          username,
          full_name: fullName?.trim() || username,
          level: 1,
        },
        { onConflict: "user_id" }
      );
      await store.loadProfile(uid);
    }
  }

  async function resetPassword(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  }

  async function signInWithGoogle() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/feed` },
    });
    if (error) throw error;
  }

  return {
    ...store,
    signIn,
    signUp,
    resetPassword,
    signInWithGoogle,
    signOut: store.signOut,
  };
}
