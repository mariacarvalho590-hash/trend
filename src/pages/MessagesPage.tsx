import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BellOff, Check, CheckCheck, Send } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn, initials, timeAgo } from "@/lib/utils";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useAuthStore } from "@/store/auth";
import { toast } from "@/store/toast";
import type { Conversation, Message, Profile } from "@/types";

export default function MessagesPage() {
  const { username } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [active, setActive] = useState<Conversation | null>(null);
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);
  const [muted, setMuted] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const toProfile = (
    userData: { user_id?: string; username?: string | null; full_name?: string | null; avatar_url?: string | null } | null | undefined,
    fallbackId?: string
  ): Profile => {
    const userId = userData?.user_id ?? fallbackId ?? "";

    return {
      id: userId,
      user_id: userId,
      username: userData?.username ?? fallbackId ?? "",
      full_name: userData?.full_name ?? null,
      bio: null,
      avatar_url: userData?.avatar_url ?? null,
      banner_url: null,
      location: null,
      social_links: null,
      level: 1,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  };

  const getDisplayName = (profile?: { full_name?: string | null; username?: string | null } | null) => {
    return profile?.full_name?.trim() || profile?.username?.trim() || "Usuário";
  };

  useEffect(() => {
    let ignore = false;

    async function loadHistory() {
      if (!active || !user || !isSupabaseConfigured) {
        if (!ignore) setMessages([]);
        return;
      }

      try {
        const partnerId = active.user.user_id;
        const { data, error } = await supabase
          .from("messages")
          .select("id,sender_id,receiver_id,content,read,created_at")
          .or(
            `and(sender_id.eq.${user.id},receiver_id.eq.${partnerId}),and(sender_id.eq.${partnerId},receiver_id.eq.${user.id})`
          )
          .order("created_at", { ascending: true });
        if (error) throw error;

        const filtered = (data ?? []) as Message[];

        if (!ignore) {
          setMessages(filtered);
          setConversations((prev) =>
            prev.map((conversation) =>
              conversation.user.user_id === partnerId ? { ...conversation, unread: 0 } : conversation
            )
          );
        }

        await (supabase.from("messages") as any)
          .update({ read: true })
          .eq("receiver_id", user.id)
          .eq("sender_id", partnerId)
          .eq("read", false);
      } catch (error) {
        if (!ignore) {
          toast.error("Erro ao carregar mensagens", (error as Error).message);
        }
      }
    }

    void loadHistory();
    return () => {
      ignore = true;
    };
  }, [active?.user.user_id, user]);

  async function loadConversations() {
    if (!isSupabaseConfigured || !user) {
      setConversations([]);
      setActive(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const targetUsername = username?.trim();
      let targetProfile: Profile | null = null;

      if (targetUsername) {
        const { data: targetUserData, error: targetUserError } = await supabase
          .from("users")
          .select("user_id,username,full_name,avatar_url")
          .eq("username", targetUsername)
          .maybeSingle();

        const targetUser = (targetUserData as {
          user_id: string;
          username: string;
          full_name: string;
          avatar_url: string | null;
        } | null);

        if (!targetUserError && targetUser) {
          targetProfile = toProfile(targetUser, targetUser.user_id);
        }
      }

      const { data, error } = await supabase
        .from("messages")
        .select("id,sender_id,receiver_id,content,read,created_at")
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;

      const msgs = (data ?? []) as any[];
      const partners = new Map<string, { last_message: any; unread: number }>();
      const profilesById = new Map<string, Profile>();

      for (const message of msgs) {
        const partnerId = message.sender_id === user.id ? message.receiver_id : message.sender_id;

        if (!partners.has(partnerId)) {
          partners.set(partnerId, { last_message: message, unread: 0 });
        }
        const current = partners.get(partnerId)!;
        if (new Date(message.created_at) > new Date(current.last_message.created_at)) {
          current.last_message = message;
        }
        if (message.receiver_id === user.id && !message.read) {
          current.unread = (current.unread || 0) + 1;
        }
      }

      const partnerIds = Array.from(partners.keys());
      if (partnerIds.length > 0) {
        const { data: profilesData, error: profilesError } = await supabase
          .from("users")
          .select("user_id,username,full_name,avatar_url")
          .in("user_id", partnerIds);

        if (!profilesError) {
          for (const profile of (profilesData ?? []) as Array<{
            user_id: string;
            username: string;
            full_name: string;
            avatar_url: string | null;
          }>) {
            profilesById.set(profile.user_id, toProfile(profile, profile.user_id));
          }
        }
      }

      let convos: Conversation[] = Array.from(partners.entries()).map(([partnerId, info]) => ({
        user: profilesById.get(partnerId) ?? toProfile(null, partnerId),
        last_message: info.last_message,
        unread: info.unread || 0,
      }));

      convos.sort(
        (a, b) =>
          new Date(b.last_message.created_at).getTime() -
          new Date(a.last_message.created_at).getTime()
      );

      const placeholderConversation =
        targetProfile &&
        !convos.some((conversation) => conversation.user.user_id === targetProfile.user_id)
          ? {
              user: targetProfile,
              last_message: {
                id: "",
                sender_id: user.id,
                receiver_id: targetProfile.user_id,
                content: "Comece uma nova conversa",
                read: true,
                created_at: new Date().toISOString(),
              },
              unread: 0,
            }
          : null;

      if (placeholderConversation) {
        convos = [placeholderConversation, ...convos];
      }

      setConversations(convos);

      if (targetUsername && targetProfile) {
        const existing = convos.find((conversation) => conversation.user.user_id === targetProfile.user_id);
        if (existing) {
          setActive(existing);
        } else if (placeholderConversation) {
          setActive(placeholderConversation);
        }
        return;
      }

      setActive((current) => {
        if (current && convos.some((conversation) => conversation.user.user_id === current.user.user_id)) {
          return current;
        }
        return convos[0] ?? null;
      });
    } catch (error) {
      toast.error("Erro ao carregar conversas", (error as Error).message);
      setConversations([]);
      setActive(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadConversations();
  }, [user?.id, username]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing]);

  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured) return;

    const channel = supabase
      .channel(`messages:${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        (payload) => {
          const incoming = payload.new as Message;
          const activePartnerId = active?.user.user_id;
          const relevant = incoming.sender_id === user.id || incoming.receiver_id === user.id;
          if (!relevant) return;

          if (
            (incoming.sender_id === user.id && incoming.receiver_id === activePartnerId) ||
            (incoming.receiver_id === user.id && incoming.sender_id === activePartnerId)
          ) {
            setMessages((prev) => (prev.some((message) => message.id === incoming.id) ? prev : [...prev, incoming]));
          }

          void (async () => {
            const partnerId = incoming.sender_id === user.id ? incoming.receiver_id : incoming.sender_id;
            const { data: partnerData } = await supabase
              .from("users")
              .select("user_id,username,full_name,avatar_url")
              .eq("user_id", partnerId)
              .maybeSingle();
            const profile = toProfile(partnerData as any, partnerId);
            const nextMessage = { ...incoming, created_at: incoming.created_at ?? new Date().toISOString() } as Message;

            setConversations((prev) => {
              const existing = prev.find((conversation) => conversation.user.user_id === partnerId);
              if (existing) {
                return prev.map((conversation) =>
                  conversation.user.user_id === partnerId
                    ? {
                        ...conversation,
                        user: conversation.user.user_id === profile.user_id ? conversation.user : profile,
                        last_message: nextMessage,
                        unread: incoming.receiver_id === user.id && incoming.sender_id !== user.id ? conversation.unread + 1 : 0,
                      }
                    : conversation
                );
              }
              return [{ user: profile, last_message: nextMessage, unread: 0 }, ...prev];
            });
          })();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [active?.user.user_id, user?.id]);

  async function send() {
    if (!draft.trim() || !active || !user || !isSupabaseConfigured) {
      if (!user) toast.error("Faça login para enviar mensagens.");
      return;
    }

    const content = draft.trim();
    setDraft("");
    setTyping(true);

    try {
      const { data, error } = await (supabase.from("messages") as any)
        .insert({
          sender_id: user.id,
          receiver_id: active.user.user_id,
          content,
          read: false,
        })
        .select("*")
        .single();
      if (error) throw error;

      const message = data as Message;
      setMessages((prev) => [...prev, message]);
      setConversations((prev) => {
        const existing = prev.find((conversation) => conversation.user.user_id === active.user.user_id);
        if (existing) {
          return prev.map((conversation) =>
            conversation.user.user_id === active.user.user_id
              ? { ...conversation, last_message: message, unread: 0 }
              : conversation
          );
        }
        return [{ user: active.user, last_message: message, unread: 0 }, ...prev];
      });
    } catch (error) {
      setDraft(content);
      toast.error("Não foi possível enviar a mensagem", (error as Error).message);
    } finally {
      setTyping(false);
    }
  }

  return (
    <div className="mx-auto grid h-[calc(100vh-8rem)] max-w-5xl grid-cols-1 gap-0 overflow-hidden px-0 py-0 md:grid-cols-[300px_1fr] md:px-4 md:py-6">
      <div className="border-r md:rounded-l-xl md:border">
        <div className="border-b p-4">
          <h1 className="text-xl font-bold">Mensagens</h1>
        </div>
        <div className="flex flex-col">
          {conversations.map((conversation) => (
            <button
              key={conversation.user.user_id}
              onClick={() => {
                setActive(conversation);
                navigate(`/messages/${conversation.user.username}`);
              }}
              className={cn(
                "flex items-center gap-3 border-b p-3 text-left hover:bg-muted",
                active?.user.user_id === conversation.user.user_id && "bg-muted"
              )}
            >
              <Avatar>
                <AvatarImage src={conversation.user.avatar_url ?? undefined} />
                <AvatarFallback>{initials(conversation.user.full_name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  {getDisplayName(conversation.user)}
                </p>
                <p className="text-muted-foreground truncate text-sm">
                  {conversation.last_message.content}
                </p>
              </div>
              {conversation.unread > 0 && <Badge variant="brand">{conversation.unread}</Badge>}
            </button>
          ))}
        </div>
      </div>

      {active ? (
        <div className="flex flex-col md:rounded-r-xl md:border md:border-l-0">
          <div className="flex items-center gap-3 border-b p-3">
            <Avatar className="size-9">
              <AvatarImage src={active.user.avatar_url ?? undefined} />
              <AvatarFallback>{initials(active.user.full_name)}</AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <p className="font-medium">{getDisplayName(active.user)}</p>
              <p className="text-muted-foreground text-xs">
                {typing ? "digitando..." : `@${active.user.username}`}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className={muted ? "text-primary" : ""}
              onClick={() => {
                setMuted((value) => !value);
                toast.success(muted ? "Conversa reativada" : "Conversa silenciada");
              }}
              title="Silenciar"
            >
              <BellOff className="size-4" />
            </Button>
          </div>

          <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-4">
            {messages.map((message) => {
              const mine = message.sender_id === user?.id;
              const senderName = mine ? "Você" : getDisplayName(active.user);
              return (
                <div
                  key={message.id}
                  className={cn("flex", mine ? "justify-end" : "justify-start")}
                >
                  <div
                    className={cn(
                      "max-w-[75%] rounded-2xl px-3 py-2 text-sm",
                      mine ? "brand-gradient text-white" : "bg-muted text-foreground"
                    )}
                  >
                    {!mine && <p className="mb-1 text-[11px] font-semibold opacity-80">{senderName}</p>}
                    <p>{message.content}</p>
                    <div
                      className={cn(
                        "mt-0.5 flex items-center justify-end gap-1 text-[10px]",
                        mine ? "text-white/70" : "text-muted-foreground"
                      )}
                    >
                      {timeAgo(message.created_at)}
                      {mine &&
                        (message.read ? (
                          <CheckCheck className="size-3" />
                        ) : (
                          <Check className="size-3" />
                        ))}
                    </div>
                  </div>
                </div>
              );
            })}
            {typing && (
              <div className="flex justify-start">
                <div className="bg-muted flex gap-1 rounded-2xl px-3 py-3">
                  <span className="size-1.5 animate-bounce rounded-full bg-foreground/50 [animation-delay:0ms]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-foreground/50 [animation-delay:150ms]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-foreground/50 [animation-delay:300ms]" />
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            className="flex gap-2 border-t p-3"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            <Input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Escreva uma mensagem..."
            />
            <Button type="submit" variant="brand" size="icon">
              <Send className="size-4" />
            </Button>
          </form>
        </div>
      ) : (
        <div className="text-muted-foreground flex items-center justify-center">
          Selecione uma conversa
        </div>
      )}
    </div>
  );
}
