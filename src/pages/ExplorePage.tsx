import { useMemo, useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { PenSquare, Sparkles, Trophy } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PostCard } from "@/components/features/PostCard";
import { SearchDropdown } from "@/components/features/SearchDropdown";
import { CommunityCard } from "@/components/features/CommunityCard";
import { ChallengeCard } from "@/components/features/ChallengeCard";
import { CATEGORIES } from "@/lib/constants";
import { initials, slugify } from "@/lib/utils";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { usePosts } from "@/hooks/usePosts";
import { EmptyState } from "@/components/features/EmptyState";
import { CreatePostModal } from "@/components/features/CreatePostModal";
import { useAuthStore } from "@/store/auth";
import { toast } from "@/store/toast";

export default function ExplorePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [debouncedQuery, setDebouncedQuery] = useState(params.get("q") ?? "");
  const [cat, setCat] = useState<string | null>(null);
  const [peopleList, setPeopleList] = useState<any[]>([]);
  const [communitiesList, setCommunitiesList] = useState<any[]>([]);
  const [challengesList, setChallengesList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchLoading, setSearchLoading] = useState(false);
  const [followState, setFollowState] = useState<Record<string, boolean>>({});
  const [followLoading, setFollowLoading] = useState<Record<string, boolean>>({});
  const [isCreatePostOpen, setIsCreatePostOpen] = useState(false);
  const { user: authUser, profile: authProfile } = useAuthStore();
  const currentUserId = authUser?.id ?? authProfile?.user_id ?? null;

  const term = q.toLowerCase().trim();

  const { posts, loading: postsLoading, refetch, removePost } = usePosts();

  async function attachJoinedState(communities: any[]) {
    if (!currentUserId || communities.length === 0) return communities;

    const communityIds = communities.map((community) => community.id);
    const { data: memberRows, error: memberError } = await supabase
      .from("community_members")
      .select("community_id")
      .eq("user_id", currentUserId)
      .in("community_id", communityIds);

    if (memberError) {
      console.warn("[Explore] failed to fetch community join state", memberError);
      return communities;
    }

    const joinedSet = new Set((memberRows ?? []).map((row: any) => row.community_id));
    return communities.map((community) => ({
      ...community,
      joined_by_me: joinedSet.has(community.id),
    }));
  }

  const people = useMemo(() => {
    const visiblePeople = peopleList.filter((p) => p.user_id !== currentUserId);
    if (!term) return visiblePeople;
    return visiblePeople.filter((p) => {
      const username = (p.username ?? "").toLowerCase();
      const fullName = (p.full_name ?? "").toLowerCase();
      return username.includes(term) || fullName.includes(term);
    });
  }, [term, peopleList, currentUserId]);

  const communities = useMemo(() => {
    if (!term) return communitiesList.filter((c) => !cat || c.category === cat);
    return communitiesList.filter(
      (c) => (!cat || c.category === cat) && c.name.toLowerCase().includes(term)
    );
  }, [term, cat, communitiesList]);

  const challenges = useMemo(() => {
    if (!term) return challengesList.filter((c) => !cat || c.category === cat);
    return challengesList.filter(
      (c) => (!cat || c.category === cat) && c.title.toLowerCase().includes(term)
    );
  }, [term, cat, challengesList]);

  async function runSearch(termValue: string) {
    if (!isSupabaseConfigured) {
      setPeopleList([]);
      setCommunitiesList([]);
      setChallengesList([]);
      return;
    }

    const trimmed = termValue.trim();
    if (!trimmed) {
      setPeopleList([]);
      setCommunitiesList([]);
      setChallengesList([]);
      return;
    }

    setSearchLoading(true);
    try {
      const searchPattern = `%${trimmed}%`;
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      const userQuery = supabase
        .from("users")
        .select("user_id,username,full_name,avatar_url")
        .or(`username.ilike.${searchPattern},full_name.ilike.${searchPattern}`)
        .limit(10);

      if (authUser?.id) {
        userQuery.neq("user_id", authUser.id);
      }

      const [{ data: userData }, { data: communityData }, { data: challengeData }] = await Promise.all([
        userQuery,
        supabase
          .from("communities")
          .select("id,name,category,avatar_url,member_count")
          .or(`name.ilike.${searchPattern},description.ilike.${searchPattern}`)
          .limit(10),
        supabase
          .from("challenges")
          .select("id,title,category,image_url,participant_count")
          .or(`title.ilike.${searchPattern},description.ilike.${searchPattern}`)
          .limit(10),
      ]);

      const uuidRe = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/;
      const cleanedPeople = ((userData as any) ?? []).filter(
        (u: any) => uuidRe.test(u.user_id) && u.user_id !== currentUserId
      );

      setPeopleList(cleanedPeople);
      setCommunitiesList(
        await attachJoinedState((communityData as any) ?? [])
      );
      setChallengesList((challengeData as any) ?? []);

      if (cleanedPeople.length > 0) {
        await refreshFollowState(cleanedPeople.map((person: any) => person.user_id));
      }
    } catch (error) {
      console.error("[Explore] search error", error);
      toast.error("Erro na busca", (error as Error).message);
      setPeopleList([]);
      setCommunitiesList([]);
      setChallengesList([]);
    } finally {
      setSearchLoading(false);
    }
  }

  async function refreshFollowState(userIds: string[]) {
    if (userIds.length === 0) return;

    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();
    if (!authUser) return;

    const { data } = await supabase
      .from("follows")
      .select("following_id")
      .eq("follower_id", authUser.id)
      .in("following_id", userIds);

    const nextState = Object.fromEntries(userIds.map((id) => [id, false]));
    for (const row of (data ?? []) as Array<{ following_id: string }>) {
      nextState[row.following_id] = true;
    }

    setFollowState((prev) => ({ ...prev, ...nextState }));
  }

  async function toggleFollow(userId: string) {
    const {
      data: { user: authUser },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !authUser) {
      toast.error("Faça login para seguir usuários.");
      return;
    }

    if (authUser.id === userId) {
      toast.error("Não é possível seguir a si mesmo.");
      return;
    }

    const currentlyFollowing = Boolean(followState[userId]);
    const nextFollowing = !currentlyFollowing;

    setFollowLoading((prev) => ({ ...prev, [userId]: true }));
    setFollowState((prev) => ({ ...prev, [userId]: nextFollowing }));

    try {
      if (currentlyFollowing) {
        const { error } = await supabase
          .from("follows")
          .delete()
          .eq("follower_id", authUser.id)
          .eq("following_id", userId);
        if (error) throw error;
        toast.success("Deixou de seguir");
      } else {
        const { data: followData, error: followError } = await (supabase.from("follows") as any)
          .insert({
            follower_id: authUser.id,
            following_id: userId,
          })
          .select("id")
          .single();
        if (followError) throw followError;

        const followId = (followData as { id?: string } | null)?.id ?? authUser.id;

        if (userId !== authUser.id) {
          const { error: notificationError } = await (supabase as any).rpc(
            "create_notification_if_not_exists",
            {
              p_user_id: userId,
              p_actor_id: authUser.id,
              p_type: "follow",
              p_reference_id: followId,
              p_content: "começou a seguir você",
            }
          );

          if (notificationError) {
            console.warn("[Explore] notification fallback failed", notificationError);
          }
        }

        toast.success("Seguindo! 👋");
      }
    } catch (error) {
      setFollowState((prev) => ({ ...prev, [userId]: currentlyFollowing }));
      toast.error("Não foi possível atualizar o follow", (error as Error).message);
    } finally {
      setFollowLoading((prev) => ({ ...prev, [userId]: false }));
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(q.trim());
    }, 500);

    return () => window.clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    if (!debouncedQuery) {
      setPeopleList([]);
      setCommunitiesList([]);
      setChallengesList([]);
      setLoading(false);
      return;
    }

    void runSearch(debouncedQuery);
  }, [debouncedQuery]);

  useEffect(() => {
    const handlePostsChanged = () => {
      void refetch();
    };

    window.addEventListener("posts:changed", handlePostsChanged);
    return () => window.removeEventListener("posts:changed", handlePostsChanged);
  }, [refetch]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      if (!isSupabaseConfigured) {
        setPeopleList([]);
        setCommunitiesList([]);
        setChallengesList([]);
        setLoading(false);
        return;
      }

      try {
        const [{ data: uData }, { data: cData }, { data: chData }] = await Promise.all([
          supabase.from("users").select("user_id,username,full_name,avatar_url").limit(100),
          supabase.from("communities").select("id,name,category,avatar_url,member_count").limit(50),
          supabase.from("challenges").select("id,title,category,image_url,participant_count").limit(50),
        ]);

        const uuidRe = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/;
        const cleanedPeople = ((uData as any) ?? []).filter(
          (u: any) => uuidRe.test(u.user_id) && u.user_id !== currentUserId
        );
        setPeopleList(cleanedPeople);
        setCommunitiesList(
          await attachJoinedState((cData as any) ?? [])
        );
        setChallengesList((chData as any) ?? []);
        await refreshFollowState(cleanedPeople.map((person: any) => person.user_id));
      } catch (e) {
        setPeopleList([]);
        setCommunitiesList([]);
        setChallengesList([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  function handleTabChange(value: string) {
    if (value === "challenges") {
      navigate("/challenges");
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Explorar</h1>
        <Button variant="brand" onClick={() => setIsCreatePostOpen(true)}>
          <PenSquare className="mr-2 size-4" />
          Criar Post
        </Button>
      </div>

      <div className="mb-4">
        <SearchDropdown
          value={q}
          onChange={setQ}
          placeholder="Buscar usuários, comunidades ou desafios"
        />
      </div>

      {searchLoading && <p className="text-muted-foreground mb-4">Buscando...</p>}

      <div className="mb-6 flex flex-wrap gap-2">
        <Badge
          variant={cat === null ? "brand" : "outline"}
          className="cursor-pointer"
          onClick={() => setCat(null)}
        >
          Todas
        </Badge>
        {CATEGORIES.map((c) => (
          <Badge
            key={c}
            variant={cat === c ? "brand" : "outline"}
            className="cursor-pointer"
            onClick={() => setCat(c)}
          >
            {c}
          </Badge>
        ))}
      </div>

      <Tabs defaultValue="posts" onValueChange={handleTabChange}>
        <TabsList className="mb-4">
          <TabsTrigger value="posts">Posts</TabsTrigger>
          <TabsTrigger value="people">Pessoas</TabsTrigger>
          <TabsTrigger value="communities">Comunidades</TabsTrigger>
          <TabsTrigger value="challenges">Desafios</TabsTrigger>
        </TabsList>

        <TabsContent value="posts" className="flex flex-col gap-4">
          {postsLoading || loading ? (
            <div className="flex flex-col gap-4">
              {[1, 2, 3].map((i) => (
                <Card key={i}>
                  <CardContent className="flex flex-col gap-3">
                    <div className="flex gap-3">
                      <div className="size-10 rounded-full bg-slate-200" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 w-32 bg-slate-200" />
                        <div className="h-3 w-20 bg-slate-200" />
                      </div>
                    </div>
                    <div className="h-16 w-full bg-slate-200" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : posts.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="Nenhum post encontrado"
              description="Nenhum conteúdo encontrado"
              action={{ label: "Criar post", onClick: () => setIsCreatePostOpen(true) }}
            />
          ) : (
            posts
              .filter((p) => p.content?.toLowerCase().includes(term))
              .map((p) => <PostCard key={p.id} post={p} onDelete={removePost} />)
          )}
        </TabsContent>

        <TabsContent value="people" className="flex flex-col gap-3">
          {searchLoading ? (
            <p className="text-muted-foreground">Buscando usuários...</p>
          ) : people.length === 0 ? (
            <p className="text-muted-foreground">Nenhum usuário encontrado.</p>
          ) : (
            people.map((p) => (
              <Card
                key={p.user_id}
                className="cursor-pointer transition-colors hover:bg-muted/50"
                onClick={() => navigate(`/profile/${p.username}`)}
              >
                <CardContent className="flex items-center gap-3">
                  <Avatar>
                    <AvatarImage src={p.avatar_url ?? undefined} />
                    <AvatarFallback>{initials(p.full_name)}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <p className="font-semibold hover:underline">{p.full_name}</p>
                    <p className="text-muted-foreground text-sm">@{p.username}</p>
                  </div>
                  <Button
                    variant={followState[p.user_id] ? "outline" : "brand"}
                    size="sm"
                    disabled={followLoading[p.user_id]}
                    onClick={(event) => {
                      event.stopPropagation();
                      void toggleFollow(p.user_id);
                    }}
                  >
                    {followLoading[p.user_id] ? "..." : followState[p.user_id] ? "Seguindo" : "Seguir"}
                  </Button>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="communities">
          {searchLoading ? (
            <p className="text-muted-foreground">Buscando comunidades...</p>
          ) : communities.length === 0 ? (
            <p className="text-muted-foreground">Nenhuma comunidade encontrada.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {communities.map((c) => (
                <div
                  key={c.id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/community/${slugify(c.name)}`)}
                >
                  <CommunityCard community={c} />
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="challenges" className="space-y-4">
          {searchLoading || loading ? (
            <div className="flex flex-col gap-4">
              {[1, 2].map((i) => (
                <Card key={i}>
                  <CardContent className="flex flex-col gap-3">
                    <div className="h-4 w-32 rounded bg-muted" />
                    <div className="h-3 w-3/4 rounded bg-muted" />
                    <div className="h-3 w-1/2 rounded bg-muted" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : challenges.length === 0 ? (
            <EmptyState
              icon={Trophy}
              title="Nenhum desafio encontrado"
              description="Participe ou crie um desafio para começar."
              action={{ label: "Criar desafio", onClick: () => navigate("/challenges/new") }}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {challenges.map((c) => (
                <div
                  key={c.id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/challenge/${c.id}`)}
                >
                  <ChallengeCard challenge={c} />
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <CreatePostModal
        open={isCreatePostOpen}
        onOpenChange={setIsCreatePostOpen}
        onPostCreated={() => {
          void refetch();
        }}
      />
    </div>
  );
}
