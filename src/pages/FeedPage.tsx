import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ImageIcon, Sparkles, Video } from "lucide-react";
import { PostCard } from "@/components/features/PostCard";
import { EmptyState } from "@/components/features/EmptyState";
import { CreatePostModal } from "@/components/features/CreatePostModal";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { usePosts } from "@/hooks/usePosts";
import { useAuthStore } from "@/store/auth";
import { initials } from "@/lib/utils";
import { publicUrl, supabase, isSupabaseConfigured } from "@/lib/supabase";
import { STORAGE_BUCKETS, POST_MAX } from "@/lib/constants";
import { toast } from "@/store/toast";
import type { Post } from "@/types";

export default function FeedPage() {
  const { posts, loading, refetch, toggleLike, toggleSave, addComment, removePost } = usePosts();
  const { profile, user } = useAuthStore();
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [posting, setPosting] = useState(false);
  const [isCreatePostOpen, setIsCreatePostOpen] = useState(false);

  useEffect(() => {
    const handlePostsChanged = () => {
      void refetch();
    };

    window.addEventListener("posts:changed", handlePostsChanged);
    return () => window.removeEventListener("posts:changed", handlePostsChanged);
  }, [refetch]);

  async function quickPost() {
    if (!text.trim()) return;
    if (!user || !isSupabaseConfigured) {
      toast.info("Modo demo", "Conecte o Supabase para publicar de verdade.");
      setText("");
      return;
    }
    setPosting(true);
    try {
      const { error } = await (supabase.from("posts") as any).insert({
        user_id: user.id,
        type: "text",
        content: text.trim(),
      });
      if (error) throw error;
      setText("");
      toast.success("Post publicado! 🚀");
      refetch();
    } catch (err) {
      toast.error("Erro ao publicar", (err as Error).message);
    } finally {
      setPosting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="mb-4 text-2xl font-bold">Feed</h1>

      {/* Composer */}
      <Card className="mb-6">
        <CardContent className="flex gap-3">
          <Avatar>
            <AvatarImage
              src={
                publicUrl(STORAGE_BUCKETS.avatars, profile?.avatar_url) ??
                undefined
              }
            />
            <AvatarFallback>{initials(profile?.full_name)}</AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, POST_MAX))}
              placeholder="O que está acontecendo?"
              className="min-h-16 resize-none border-0 px-0 shadow-none focus-visible:ring-0"
            />
            <div className="mt-2 flex items-center justify-between">
              <div className="text-muted-foreground flex gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsCreatePostOpen(true)}
                >
                  <ImageIcon className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsCreatePostOpen(true)}
                >
                  <Video className="size-4" />
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground text-xs">
                  {text.length}/{POST_MAX}
                </span>
                <Button
                  variant="brand"
                  size="sm"
                  disabled={!text.trim() || posting}
                  onClick={quickPost}
                >
                  Publicar
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex flex-col gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="flex flex-col gap-3">
                <div className="flex gap-3">
                  <Skeleton className="size-10 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
                <Skeleton className="h-16 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : posts.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Seu feed está vazio"
          description="Siga pessoas e comunidades para ver posts aqui."
          action={{ label: "Criar post", onClick: () => setIsCreatePostOpen(true) }}
        />
      ) : (
        <div className="flex flex-col gap-4">
          {posts.map((p: Post) => (
            <PostCard
              key={p.id}
              post={p}
              onLike={toggleLike}
              onSave={toggleSave}
              onComment={addComment}
              onDelete={removePost}
            />
          ))}
        </div>
      )}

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
