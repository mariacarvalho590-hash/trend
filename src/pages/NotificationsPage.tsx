import { useEffect, useState } from "react";
import {
  AtSign,
  Bell,
  CheckCheck,
  Heart,
  MessageCircle,
  Reply,
  UserPlus,
} from "lucide-react";
import { useAuthStore } from "@/store/auth";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/features/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { NotificationItem } from "@/components/features/NotificationItem";
import { timeAgo } from "@/lib/utils";
import type { Notification, NotificationType, Profile } from "@/types";
import { toast } from "@/store/toast";

const iconMap: Record<NotificationType, React.ReactNode> = {
  follow: <UserPlus className="size-4 text-[#2563EB]" />,
  like: <Heart className="size-4 text-red-500" />,
  comment: <MessageCircle className="size-4 text-[#06B6D4]" />,
  mention: <AtSign className="size-4 text-[#8B5CF6]" />,
  reply: <Reply className="size-4 text-[#06B6D4]" />,
  new_post: <Bell className="size-4 text-[#8B5CF6]" />,
};

const NOTIFICATIONS_PAGE_SIZE = 40;

export default function NotificationsPage() {
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuthStore();

  useEffect(() => {
    async function loadNotifications() {
      setLoading(true);
      if (!user || !isSupabaseConfigured) {
        setItems([]);
        setLoading(false);
        return;
      }

      try {
        const {
          data: { user: authUser },
        } = await supabase.auth.getUser();
        const resolvedUserId = authUser?.id ?? user?.id;

        console.log("[NotificationsPage] loading notifications for", {
          storeUser: user?.id,
          authUser: authUser?.id,
          resolvedUserId,
        });

        if (!resolvedUserId) {
          throw new Error("Usuário não autenticado.");
        }

        const { data, error } = await (supabase.rpc as any)("get_notifications_for_user", {
          p_user_id: resolvedUserId,
        });

        console.log("[NotificationsPage] notifications rpc", { data, error });

        if (error) {
          console.warn("[NotificationsPage] rpc failed, falling back to direct query", error);
          const { data: fallbackData, error: fallbackError } = await supabase
            .from("notifications")
            .select("id,user_id,actor_id,type,reference_id,content,read,created_at")
            .eq("user_id", resolvedUserId)
            .order("created_at", { ascending: false })
            .limit(NOTIFICATIONS_PAGE_SIZE);

          if (fallbackError) throw fallbackError;

          setItems((fallbackData ?? []) as Notification[]);
          return;
        }

        const notifications = (data ?? []) as Notification[];
        const uniqueNotifications = Array.from(
          notifications
            .reduce((map, notification) => {
              const key = [
                notification.actor_id ?? "none",
                notification.type,
                notification.reference_id ?? "none",
                notification.content,
              ].join("|");

              const existing = map.get(key);
              if (!existing || new Date(notification.created_at).getTime() > new Date(existing.created_at).getTime()) {
                map.set(key, notification);
              }

              return map;
            }, new Map<string, Notification>())
            .values()
        );

        const filtered = uniqueNotifications
          .filter((notification) => {
            if (!notification.reference_id) return true;
            if (
              notification.type === "follow" ||
              notification.type === "mention" ||
              notification.type === "reply" ||
              notification.type === "new_post"
            ) {
              return true;
            }
            if (typeof notification.reference_id !== "string") return false;
            return notification.reference_id.length > 0;
          })
          .sort(
            (a, b) =>
              new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          )
          .map((notification) => {
            const actorName =
              notification.actor?.full_name ||
              notification.actor_full_name ||
              notification.actor?.username ||
              notification.actor_username ||
              "TrendHub";

            return {
              ...notification,
              actor: notification.actor
                ? notification.actor
                : notification.actor_id
                  ? ({
                      user_id: notification.actor_id,
                      id: notification.actor_id,
                      username: notification.actor_username ?? "",
                      full_name: notification.actor_full_name ?? null,
                      bio: null,
                      avatar_url: notification.actor_avatar_url ?? null,
                      banner_url: null,
                      location: null,
                      social_links: null,
                      level: 1,
                      created_at: new Date().toISOString(),
                      updated_at: new Date().toISOString(),
                    } as Profile)
                  : undefined,
              actor_full_name: actorName,
            };
          });

        setItems(filtered as Notification[]);
      } catch (err) {
        toast.error("Erro ao carregar notificações", (err as Error).message);
        setItems([]);
      } finally {
        setLoading(false);
      }
    }

    loadNotifications();
  }, [user]);

  async function markAll() {
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    if (!user || !isSupabaseConfigured) {
      toast.success("Todas marcadas como lidas");
      return;
    }

    const { error } = await (supabase.from("notifications") as any)
      .update({ read: true })
      .eq("user_id", user.id)
      .eq("read", false);

    if (error) {
      toast.error("Não foi possível marcar todas como lidas");
      return;
    }

    toast.success("Todas marcadas como lidas");
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Notificações</h1>
        <Button variant="outline" size="sm" onClick={markAll}>
          <CheckCheck className="size-4" /> Marcar todas como lidas
        </Button>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((idx) => (
            <Card key={idx} className="animate-pulse">
              <div className="flex items-center gap-3 p-4">
                <div className="bg-muted size-12 rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-3/4 rounded bg-muted" />
                  <div className="h-3 w-1/2 rounded bg-muted" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Sem notificações"
          description="Quando alguém interagir com você, aparecerá aqui."
        />
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((n) => (
            <NotificationItem key={n.id} notification={n} icon={iconMap[n.type]} />
          ))}
        </div>
      )}
    </div>
  );
}
