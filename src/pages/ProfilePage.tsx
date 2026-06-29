import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Globe,
  Instagram,
  Link as LinkIcon,
  MapPin,
  MessageCircle,
  Youtube,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PostCard } from "@/components/features/PostCard";
import { EditProfileDialog } from "@/components/features/EditProfileDialog";
import { useAuthStore } from "@/store/auth";
import { compactNumber, initials, timeAgo } from "@/lib/utils";
import { publicUrl, supabase, isSupabaseConfigured } from "@/lib/supabase";
import { STORAGE_BUCKETS } from "@/lib/constants";
import { toast } from "@/store/toast";
import type { Profile } from "@/types";

export default function ProfilePage() {
  const { username } = useParams();
  const navigate = useNavigate();
  const { profile: me } = useAuthStore();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [saved, setSaved] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [following, setFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);

  function removePost(postId: string) {
    setPosts((prev) => prev.filter((post) => post.id !== postId));
  }

  useEffect(() => {
    (async () => {
      setLoading(true);
      if (!username) {
        setProfile(me ?? null);
        setPosts([]);
        setSaved([]);
        setLoading(false);
        return;
      }
      if (!isSupabaseConfigured) {
        setProfile(me ?? null);
        setPosts([]);
        setSaved([]);
        setLoading(false);
        return;
      }
      try {
        const targetUsername = username?.trim();

        if (!targetUsername) {
          if (!me) {
            setProfile(null);
            setPosts([]);
            setSaved([]);
            setFollowersCount(0);
            setFollowingCount(0);
            setFollowing(false);
            return;
          }

          const prof = me as Profile;
          setProfile(prof);
          const [{ count: followerCount }, { count: followingCount }] = await Promise.all([
            supabase
              .from("follows")
              .select("*", { count: "exact", head: true })
              .eq("following_id", prof.user_id),
            supabase
              .from("follows")
              .select("*", { count: "exact", head: true })
              .eq("follower_id", prof.user_id),
          ]);
          setFollowersCount(followerCount ?? 0);
          setFollowingCount(followingCount ?? 0);

          const { data: pData } = await supabase
            .from("posts")
            .select("*")
            .eq("user_id", prof.user_id)
            .order("created_at", { ascending: false })
            .limit(50);
          setPosts((pData as any) ?? []);

          const { data: sData } = await supabase
            .from("saved_posts")
            .select("post_id")
            .eq("user_id", me.user_id);
          const savedIds = (sData ?? []).map((s: any) => s.post_id);
          if (savedIds.length > 0) {
            const { data: sp } = await supabase
              .from("posts")
              .select("*")
              .in("id", savedIds)
              .order("created_at", { ascending: false });
            setSaved((sp as any) ?? []);
          } else {
            setSaved([]);
          }
          setFollowing(false);
          return;
        }

        const { data, error } = await supabase
          .from("users")
          .select("*")
          .eq("username", targetUsername)
          .maybeSingle();

        if (error) throw error;
        if (!data) {
          setProfile(null);
          setPosts([]);
          setSaved([]);
          setFollowersCount(0);
          setFollowingCount(0);
          setFollowing(false);
          return;
        }

        const prof = data as Profile;
        setProfile(prof);

        const [{ count: followerCount }, { count: followingCount }] = await Promise.all([
          supabase
            .from("follows")
            .select("*", { count: "exact", head: true })
            .eq("following_id", prof.user_id),
          supabase
            .from("follows")
            .select("*", { count: "exact", head: true })
            .eq("follower_id", prof.user_id),
        ]);
        setFollowersCount(followerCount ?? 0);
        setFollowingCount(followingCount ?? 0);

        const { data: pData } = await supabase
          .from("posts")
          .select("*")
          .eq("user_id", prof.user_id)
          .order("created_at", { ascending: false })
          .limit(50);
        setPosts((pData as any) ?? []);

        if (me && me.user_id !== prof.user_id) {
          const { data: relationship } = await supabase
            .from("follows")
            .select("id")
            .eq("follower_id", me.user_id)
            .eq("following_id", prof.user_id)
            .maybeSingle();
          setFollowing(Boolean(relationship));
        } else {
          setFollowing(false);
        }

        if (me && me.user_id === prof.user_id) {
          const { data: sData } = await supabase
            .from("saved_posts")
            .select("post_id")
            .eq("user_id", me.user_id);
          const savedIds = (sData ?? []).map((s: any) => s.post_id);
          if (savedIds.length > 0) {
            const { data: sp } = await supabase
              .from("posts")
              .select("*")
              .in("id", savedIds)
              .order("created_at", { ascending: false });
            setSaved((sp as any) ?? []);
          } else {
            setSaved([]);
          }
        } else {
          setSaved([]);
        }
      } catch (e) {
        toast.error("Erro ao carregar perfil", (e as Error).message);
        setProfile(null);
        setPosts([]);
        setSaved([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [username, me]);

  async function toggleFollow() {
    if (!profile || isMe) {
      toast.error("Não é possível seguir a si mesmo.");
      return;
    }

    if (!isSupabaseConfigured) {
      toast.error("Conecte o Supabase para seguir usuários.");
      return;
    }

    const {
      data: { user: authUser },
      error: authError,
    } = await supabase.auth.getUser();

    console.log("[Follow] click", {
      profile: profile.username,
      profileUserId: profile.user_id,
      authUser: authUser?.id,
      authError,
      currentlyFollowing: following,
    });

    if (authError || !authUser) {
      toast.error("Faça login para seguir usuários.");
      return;
    }

    if (authUser.id === profile.user_id) {
      toast.error("Não é possível seguir a si mesmo.");
      return;
    }

    setFollowLoading(true);
    const nextFollowing = !following;
    const previousFollowing = following;

    setFollowing(nextFollowing);
    setFollowersCount((count) => (nextFollowing ? count + 1 : Math.max(count - 1, 0)));

    try {
      if (nextFollowing) {
        const { data: followData, error: followError } = await (supabase.from("follows") as any)
          .insert({
            follower_id: authUser.id,
            following_id: profile.user_id,
          })
          .select("id")
          .single();
        if (followError) throw followError;

        const followId = (followData as { id?: string } | null)?.id ?? authUser.id;

        if (profile.user_id !== authUser.id) {
          const { error: notificationError } = await (supabase as any).rpc(
            "create_notification_if_not_exists",
            {
              p_user_id: profile.user_id,
              p_actor_id: authUser.id,
              p_type: "follow",
              p_reference_id: followId,
              p_content: "começou a seguir você",
            }
          );

          if (notificationError) {
            console.warn("[Follow] notification fallback failed", notificationError);
          }
        }

        toast.success("Seguindo! 👋");
      } else {
        const { error } = await supabase
          .from("follows")
          .delete()
          .eq("follower_id", authUser.id)
          .eq("following_id", profile.user_id);
        if (error) throw error;
        toast.success("Deixou de seguir");
      }
    } catch (error) {
      setFollowing(previousFollowing);
      setFollowersCount((count) => (previousFollowing ? count + 1 : Math.max(count - 1, 0)));
      console.error("[Follow] error", error);
      toast.error("Não foi possível atualizar o follow", (error as Error).message);
    } finally {
      setFollowLoading(false);
    }
  }

  if (loading)
    return (
      <div className="p-8 text-center">
        <div className="text-muted-foreground">Carregando...</div>
      </div>
    );

  if (!profile)
    return (
      <div className="p-8 text-center text-muted-foreground">
        Perfil não encontrado.
      </div>
    );

  const isMe = me?.username === profile.username;
  const banner = publicUrl(STORAGE_BUCKETS.banners, profile.banner_url);
  const avatar = publicUrl(STORAGE_BUCKETS.avatars, profile.avatar_url);
  const social = profile.social_links ?? {};

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <Card className="overflow-hidden p-0">
        <div
          className="brand-gradient h-40 bg-cover bg-center"
          style={banner ? { backgroundImage: `url(${banner})` } : undefined}
        />
        <CardContent className="-mt-12 flex flex-col gap-4 pb-6">
          <div className="flex items-end justify-between">
            <Avatar className="border-background size-24 border-4">
              <AvatarImage src={avatar ?? undefined} />
              <AvatarFallback className="text-2xl">
                {initials(profile.full_name)}
              </AvatarFallback>
            </Avatar>
            {isMe ? (
              <EditProfileDialog profile={profile} onSaved={setProfile} />
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  onClick={() => navigate(`/messages/${profile.username}`)}
                >
                  <MessageCircle className="mr-2 size-4" />
                  Mensagem
                </Button>
                <Button
                  variant={following ? "outline" : "brand"}
                  onClick={toggleFollow}
                  disabled={followLoading || !me}
                >
                  {followLoading ? "..." : following ? "Seguindo" : "Seguir"}
                </Button>
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">{profile.full_name}</h1>
              <Badge variant="brand">Nível {profile.level}</Badge>
            </div>
            <p className="text-muted-foreground">@{profile.username}</p>
            {profile.bio && <p className="mt-2">{profile.bio}</p>}

            <div className="text-muted-foreground mt-3 flex flex-wrap items-center gap-4 text-sm">
              {profile.location && (
                <span className="flex items-center gap-1">
                  <MapPin className="size-4" /> {profile.location}
                </span>
              )}
              {social.instagram && (
                <a className="flex items-center gap-1 hover:text-foreground">
                  <Instagram className="size-4" /> {social.instagram}
                </a>
              )}
              {social.youtube && (
                <a
                  href={social.youtube}
                  className="flex items-center gap-1 hover:text-foreground"
                >
                  <Youtube className="size-4" /> YouTube
                </a>
              )}
              {social.website && (
                <a
                  href={social.website}
                  className="flex items-center gap-1 hover:text-foreground"
                >
                  <Globe className="size-4" /> Website
                </a>
              )}
            </div>

            <div className="mt-3 flex gap-4 text-sm">
              <span>
                <b>{compactNumber(followersCount)}</b>{" "}
                <span className="text-muted-foreground">seguidores</span>
              </span>
              <span>
                <b>{compactNumber(followingCount)}</b>{" "}
                <span className="text-muted-foreground">seguindo</span>
              </span>
              <span className="text-muted-foreground flex items-center gap-1">
                <LinkIcon className="size-3.5" /> Entrou{" "}
                {timeAgo(profile.created_at)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="posts" className="mt-6">
        <TabsList className="mb-4">
          <TabsTrigger value="posts">Posts</TabsTrigger>
          <TabsTrigger value="saved">Salvos</TabsTrigger>
        </TabsList>
        <TabsContent value="posts" className="flex flex-col gap-4">
          {posts.length === 0 ? (
            <div className="text-muted-foreground">Nenhum post ainda.</div>
          ) : (
            posts.map((p) => (
              <PostCard key={p.id} post={{ ...p, author: profile }} onDelete={removePost} />
            ))
          )}
        </TabsContent>
        <TabsContent value="saved" className="flex flex-col gap-4">
          {saved.length === 0 ? (
            <div className="text-muted-foreground">Nenhum post salvo.</div>
          ) : (
            saved.map((p) => <PostCard key={p.id} post={p} />)
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
