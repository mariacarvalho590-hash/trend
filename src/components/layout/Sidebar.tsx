import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  Bell,
  Compass,
  Home,
  LogOut,
  MessageCircle,
  PlusSquare,
  Settings,
  Trophy,
  User,
  Users,
} from "lucide-react";
import { Logo } from "./Logo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { cn, initials } from "@/lib/utils";
import { publicUrl } from "@/lib/supabase";
import { STORAGE_BUCKETS } from "@/lib/constants";
import { CreatePostModal } from "@/components/features/CreatePostModal";

const nav = [
  { to: "/feed", label: "Feed", icon: Home },
  { to: "/explore", label: "Explorar", icon: Compass },
  { to: "/communities", label: "Comunidades", icon: Users },
  { to: "/challenges", label: "Desafios", icon: Trophy },
  { to: "/messages", label: "Mensagens", icon: MessageCircle },
  { to: "/notifications", label: "Notificações", icon: Bell },
];

export function Sidebar() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [isCreatePostOpen, setIsCreatePostOpen] = useState(false);

  return (
    <>
    <aside className="bg-sidebar sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r p-4 md:flex">
      <Logo className="mb-6 px-2" />

      <nav className="flex flex-1 flex-col gap-1">
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )
            }
          >
            <item.icon className="size-5" />
            {item.label}
          </NavLink>
        ))}

        <Button
          variant="brand"
          className="mt-4"
          onClick={() => setIsCreatePostOpen(true)}
        >
          <PlusSquare className="size-4" /> Criar
        </Button>
      </nav>

      <div className="mt-auto flex flex-col gap-1 border-t pt-4">
        <NavLink
          to={profile ? `/profile/${profile.username}` : "/feed"}
          className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-muted"
        >
          <Avatar className="size-9">
            <AvatarImage
              src={
                publicUrl(STORAGE_BUCKETS.avatars, profile?.avatar_url) ??
                undefined
              }
            />
            <AvatarFallback>{initials(profile?.full_name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">
              {profile?.full_name || profile?.username || "Usuário"}
            </p>
            <p className="text-muted-foreground truncate text-xs">
              @{profile?.username ?? "demo"}
            </p>
          </div>
        </NavLink>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="flex-1 justify-start"
            onClick={() => navigate("/settings")}
          >
            <Settings className="size-4" /> Config.
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={async () => {
              await signOut();
              navigate("/");
            }}
            aria-label="Sair"
          >
            <LogOut className="size-4" />
          </Button>
        </div>
      </div>
    </aside>

    <CreatePostModal
      open={isCreatePostOpen}
      onOpenChange={setIsCreatePostOpen}
      onPostCreated={() => {
        void window.dispatchEvent(new Event("posts:changed"));
      }}
    />
    </>
  );
}

export function MobileNav() {
  const items = [
    { to: "/feed", icon: Home },
    { to: "/explore", icon: Compass },
    { to: "/create-post", icon: PlusSquare },
    { to: "/messages", icon: MessageCircle },
    { to: "/notifications", icon: Bell },
  ];
  return (
    <nav className="bg-sidebar fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t py-2 md:hidden">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            cn(
              "flex items-center justify-center rounded-lg p-2.5",
              isActive ? "text-primary" : "text-muted-foreground"
            )
          }
        >
          <item.icon className="size-6" />
        </NavLink>
      ))}
    </nav>
  );
}
