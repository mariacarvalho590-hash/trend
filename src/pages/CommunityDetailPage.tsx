import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { ScrollText, Shield, Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PostCard } from "@/components/features/PostCard";
import { EmptyState } from "@/components/features/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { compactNumber, initials, slugify } from "@/lib/utils";
import { STORAGE_BUCKETS } from "@/lib/constants";
import { supabase, publicUrl, isSupabaseConfigured } from "@/lib/supabase";
import { useAuthStore } from "@/store/auth";
import { toast } from "@/store/toast";
import type { Community, CommunityMember, Post, Profile } from "@/types";

export default function CommunityDetailPage() {
  const { slug, id } = useParams();
  const { user } = useAuthStore();
  const [community, setCommunity] = useState<Community | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [members, setMembers] = useState<Array<CommunityMember & { author?: Profile | null }>>([]);
  const [joined, setJoined] = useState(false);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadCommunity() {
      setLoading(true);
      const routeParam = slug ?? id;
      if (!routeParam || !isSupabaseConfigured) {
        if (active) {
          setCommunity(null);
          setPosts([]);
          setJoined(false);
          setLoading(false);
        }
        return;
      }

      try {
        const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/.test(routeParam);
        let communityData: Community | null = null;

        if (isUuid) {
          const { data, error } = await supabase
            .from("communities")
            .select("*")
            .eq("id", routeParam)
            .maybeSingle();
          if (error) throw error;
          communityData = (data as Community | null) ?? null;
        } else {
          const { data, error } = await supabase.from("communities").select("*").limit(100);
          if (error) throw error;
          communityData = ((data as Community[] | null) ?? []).find(
            (item) => slugify(item.name) === routeParam
          ) ?? null;
        }

        if (!communityData) {
          if (active) {
            toast.error("Comunidade não encontrada");
            setCommunity(null);
            setPosts([]);
            setJoined(false);
          }
          return;
        }

        if (!active) return;

        setCommunity(communityData);

        const { data: membershipData, error: membershipError } = await supabase
          .from("community_members")
          .select("user_id,role,joined_at")
          .eq("community_id", communityData.id)
          .order("joined_at", { ascending: false })
          .limit(100);
        if (membershipError) throw membershipError;

        const membersList = ((membershipData ?? []) as CommunityMember[]).map((member) => ({
          ...member,
          author: null,
        }));
        setJoined(Boolean(membersList.find((member) => member.user_id === user?.id)));

        if (membersList.length > 0) {
          const userIds = Array.from(new Set(membersList.map((member) => member.user_id)));
          const { data: profiles, error: profileError } = await supabase
            .from("users")
            .select("user_id,username,full_name,avatar_url")
            .in("user_id", userIds);

          if (!profileError) {
            const profileMap = new Map(
              ((profiles ?? []) as Profile[]).map((profile) => [profile.user_id, profile])
            );
            setMembers(
              membersList.map((member) => ({
                ...member,
                author: profileMap.get(member.user_id) ?? null,
              }))
            );
          } else {
            setMembers(membersList);
          }
        } else {
          setMembers([]);
        }

        const { data: postsData, error: postsError } = await supabase
          .from("posts")
          .select("*")
          .eq("community_id", communityData.id)
          .order("created_at", { ascending: false })
          .limit(50);

        if (postsError) throw postsError;

        const rows = (postsData ?? []) as Post[];
        if (rows.length > 0) {
          const userIds = Array.from(new Set(rows.map((p) => p.user_id)));
          if (userIds.length > 0) {
            const { data: profiles, error: profileError } = await supabase
              .from("users")
              .select("user_id,username,full_name,avatar_url")
              .in("user_id", userIds);

            if (!profileError) {
              const profileMap = new Map(
                ((profiles ?? []) as Profile[]).map((profile) => [profile.user_id, profile])
              );
              rows.forEach((row) => {
                (row as any).author = profileMap.get(row.user_id) ?? null;
              });
            }
          }
        }

        if (active) {
          setPosts(rows);
        }
      } catch (error) {
        if (active) {
          toast.error("Erro ao carregar comunidade", (error as Error).message);
          setCommunity(null);
          setPosts([]);
          setJoined(false);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadCommunity();
    return () => {
      active = false;
    };
  }, [slug, id, user?.id]);

  function removePost(postId: string) {
    setPosts((prev) => prev.filter((post) => post.id !== postId));
  }

  async function toggleMembership() {
    if (!community || !user) {
      toast.error("Faça login para entrar nesta comunidade");
      return;
    }

    setJoining(true);
    try {
      if (joined) {
        const { error } = await supabase
          .from("community_members")
          .delete()
          .eq("community_id", community.id)
          .eq("user_id", user.id);
        if (error) throw error;
        setJoined(false);
        setCommunity((prev) => (prev ? { ...prev, member_count: Math.max(prev.member_count - 1, 0) } : prev));
        setMembers((prev) => prev.filter((member) => member.user_id !== user.id));
        toast.success("Você saiu da comunidade");
      } else {
        const { data: existing, error: existingError } = await supabase
          .from("community_members")
          .select("id")
          .eq("community_id", community.id)
          .eq("user_id", user.id)
          .maybeSingle();

        if (existingError) throw existingError;
        if (existing) {
          setJoined(true);
          toast.success("Você já faz parte da comunidade");
          return;
        }

        const { error } = await (supabase.from("community_members") as any).insert({
          community_id: community.id,
          user_id: user.id,
          role: "member",
        });

        if (error) throw error;
        setJoined(true);
        setCommunity((prev) => (prev ? { ...prev, member_count: prev.member_count + 1 } : prev));
        setMembers((prev) => [
          {
            id: "",
            community_id: community.id,
            user_id: user.id,
            role: "member",
            joined_at: new Date().toISOString(),
            author: null,
          },
          ...prev,
        ]);
        toast.success("Você entrou na comunidade! 🎉");
      }
    } catch (error) {
      toast.error("Não foi possível atualizar a participação", (error as Error).message);
    } finally {
      setJoining(false);
    }
  }

  const avatar = publicUrl(STORAGE_BUCKETS.communityAvatars, community?.avatar_url);
  const banner = publicUrl(STORAGE_BUCKETS.banners, community?.banner_url);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
      ) : !community ? (
        <EmptyState
          icon={Users}
          title="Comunidade não encontrada"
          description="Verifique se a comunidade existe ou tente novamente mais tarde."
        />
      ) : (
        <>
          <Card className="overflow-hidden p-0">
            {banner ? (
              <img
                src={banner}
                alt={`${community.name} banner`}
                className="h-32 w-full object-cover"
              />
            ) : (
              <div className="brand-gradient h-32" />
            )}
            <CardContent className="-mt-10 flex flex-col gap-4 pb-6">
              <div className="flex items-end justify-between">
                <Avatar className="border-background size-20 border-4">
                  <AvatarImage src={avatar ?? undefined} />
                  <AvatarFallback>{initials(community.name)}</AvatarFallback>
                </Avatar>
                <Button
                  variant={joined ? "outline" : "brand"}
                  onClick={toggleMembership}
                  disabled={joining}
                >
                  {joining ? "Carregando..." : joined ? "Sair" : "Entrar"}
                </Button>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-bold">{community.name}</h1>
                  <Badge variant="secondary">{community.category}</Badge>
                </div>
                <p className="text-muted-foreground mt-1">
                  {community.description}
                </p>
                <p className="text-muted-foreground mt-2 flex items-center gap-1 text-sm">
                  <Users className="size-4" />
                  {compactNumber(community.member_count)} membros
                </p>
              </div>
            </CardContent>
          </Card>

          <Tabs defaultValue="posts" className="mt-6">
            <TabsList className="mb-4">
              <TabsTrigger value="posts">Posts</TabsTrigger>
              <TabsTrigger value="members">Membros</TabsTrigger>
              <TabsTrigger value="rules">
                <ScrollText className="size-4" /> Regras
              </TabsTrigger>
              <TabsTrigger value="mods">
                <Shield className="size-4" /> Equipe
              </TabsTrigger>
            </TabsList>

            <TabsContent value="posts" className="flex flex-col gap-4">
              {posts.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="Nenhum post ainda"
                  description="Seja o primeiro a compartilhar conteúdo nesta comunidade."
                />
              ) : (
                posts.map((p) => (
                  <PostCard
                    key={p.id}
                    post={{ ...p, community } as any}
                    onDelete={removePost}
                  />
                ))
              )}
            </TabsContent>

            <TabsContent value="rules">
              <Card>
                <CardHeader>
                  <CardTitle>Regras da comunidade</CardTitle>
                </CardHeader>
                <CardContent>
                  <pre className="text-muted-foreground whitespace-pre-wrap font-sans text-sm">
                    {community.rules ?? "Esta comunidade ainda não definiu regras."}
                  </pre>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="members">
              <Card>
                <CardHeader>
                  <CardTitle>Todos os membros</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {members.length === 0 ? (
                    <p className="text-muted-foreground">Nenhum membro cadastrado ainda.</p>
                  ) : (
                    members.map((member) => (
                      <div key={member.user_id} className="flex items-center gap-3 rounded-xl border p-3">
                        <Avatar>
                          <AvatarImage
                            src={publicUrl(STORAGE_BUCKETS.avatars, member.author?.avatar_url) ?? undefined}
                          />
                          <AvatarFallback>{initials(member.author?.full_name ?? member.author?.username ?? "")}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <p className="font-medium">
                            {member.author?.full_name ?? member.author?.username ?? "Usuário"}
                          </p>
                          <p className="text-muted-foreground text-sm">
                            @{member.author?.username ?? member.user_id}
                          </p>
                        </div>
                        <Badge variant={member.role === "admin" ? "brand" : member.role === "moderator" ? "secondary" : "outline"}>
                          {member.role === "admin" ? "Admin" : member.role === "moderator" ? "Moderator" : "Membro"}
                        </Badge>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="mods">
              <Card>
                <CardHeader>
                  <CardTitle>Administradores e moderadores</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  {members.filter((member) => member.role !== "member").length === 0 ? (
                    <p className="text-muted-foreground">Nenhum administrador ou moderador definido.</p>
                  ) : (
                    members
                      .filter((member) => member.role !== "member")
                      .map((member) => (
                        <div key={member.user_id} className="flex items-center gap-3">
                          <Avatar>
                            <AvatarImage
                              src={publicUrl(STORAGE_BUCKETS.avatars, member.author?.avatar_url) ?? undefined}
                            />
                            <AvatarFallback>{initials(member.author?.full_name ?? member.author?.username ?? "")}</AvatarFallback>
                          </Avatar>
                          <div className="flex-1">
                            <p className="font-medium">
                              {member.author?.full_name ?? member.author?.username ?? "Usuário"}
                            </p>
                            <p className="text-muted-foreground text-sm">
                              @{member.author?.username ?? member.user_id}
                            </p>
                          </div>
                          <Badge variant={member.role === "admin" ? "brand" : "secondary"}>
                            {member.role === "admin" ? "Admin" : "Moderator"}
                          </Badge>
                        </div>
                      ))
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
