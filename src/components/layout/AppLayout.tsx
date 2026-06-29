import { Outlet, useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { Sidebar, MobileNav } from "./Sidebar";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { Input } from "@/components/ui/input";
import { isSupabaseConfigured } from "@/lib/supabase";

export function AppLayout() {
  const navigate = useNavigate();
  return (
    <div className="bg-background flex min-h-screen">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="bg-background/80 sticky top-0 z-30 flex items-center gap-3 border-b px-4 py-3 backdrop-blur">
          <Logo className="md:hidden" withText={false} />
          <form
            className="relative flex-1 max-w-md"
            onSubmit={(e) => {
              e.preventDefault();
              const q = new FormData(e.currentTarget).get("q");
              navigate(`/explore?q=${encodeURIComponent(String(q ?? ""))}`);
            }}
          >
            <Search className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
            <Input
              name="q"
              placeholder="Buscar pessoas, comunidades, desafios..."
              className="pl-9"
            />
          </form>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </header>

        {!isSupabaseConfigured && (
          <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-center text-xs text-amber-600 dark:text-amber-400">
            Modo demonstração — configure <code>.env.local</code> com suas
            credenciais do Supabase para ativar dados reais.
          </div>
        )}

        <main className="flex-1 pb-20 md:pb-0">
          <Outlet />
        </main>
      </div>

      <MobileNav />
    </div>
  );
}
