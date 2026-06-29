import { useCallback, useEffect, useState } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useAuthStore } from "@/store/auth";
import { toast } from "@/store/toast";
import type { Post } from "@/types";

export function usePosts(filter?: { communityId?: string; userId?: string }) {
  const { user } = useAuthStore();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    if (!isSupabaseConfigured) {
      setPosts([]);
      setLoading(false);
      return;
    }

    const PAGE_SIZE = 20;
    let query = supabase
      .from("posts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(PAGE_SIZE);

    if (filter?.communityId) query = query.eq("community_id", filter.communityId);
    if (filter?.userId) query = query.eq("user_id", filter.userId);

    const { data, error } = await query;
    if (error) {
      toast.error("Erro ao carregar posts", error.message);
      setLoading(false);
      return;
    }

    const rows = (data ?? []) as unknown as Post[];

    const userIds = Array.from(new Set(rows.map((p) => p.user_id).filter(Boolean)));
    if (userIds.length > 0) {
      const { data: profiles, error: profErr } = await supabase
        .from("users")
        .select("user_id,username,full_name,avatar_url")
        .in("user_id", userIds);
      if (!profErr) {
        const profileMap = new Map((profiles ?? []).map((pr: any) => [pr.user_id, pr]));
        for (const p of rows) {
          (p as any).author = profileMap.get(p.user_id) ?? null;
        }
      }
    }

    if (rows.length) {
      const ids = rows.map((p) => p.id);
      const [likesResult, commentsResult, savedResult] = await Promise.all([
        (supabase.from("likes") as any)
          .select("post_id, user_id")
          .in("post_id", ids),
        (supabase.from("comments") as any)
          .select("post_id")
          .in("post_id", ids),
        user
          ? (supabase.from("saved_posts") as any)
              .select("post_id")
              .eq("user_id", user.id)
              .in("post_id", ids)
          : Promise.resolve({ data: [] as { post_id: string }[] }),
      ]);

      const likes = (likesResult.data ?? []) as { post_id: string; user_id: string }[];
      const comments = (commentsResult.data ?? []) as { post_id: string }[];
      const saved = (savedResult.data ?? []) as { post_id: string }[];
      const savedSet = new Set(saved.map((item) => item.post_id));
      const commentCounts = comments.reduce<Record<string, number>>((acc, item) => {
        acc[item.post_id] = (acc[item.post_id] ?? 0) + 1;
        return acc;
      }, {});

      for (const p of rows) {
        const pl = likes.filter((like) => like.post_id === p.id);
        p.like_count = pl.length;
        p.liked_by_me = pl.some((like) => like.user_id === user?.id);
        p.saved_by_me = savedSet.has(p.id);
        p.comment_count = commentCounts[p.id] ?? 0;
      }
    }

    setPosts(rows);
    setLoading(false);
  }, [filter?.communityId, filter?.userId, user]);

  useEffect(() => {
    void fetchPosts();
  }, [fetchPosts]);

  async function toggleLike(post: Post) {
    if (!user) return toast.error("Faça login para curtir.");
    const liked = Boolean(post.liked_by_me);
    const nextCount = (post.like_count ?? 0) + (liked ? -1 : 1);
    setPosts((prev) =>
      prev.map((item) =>
        item.id === post.id
          ? {
              ...item,
              liked_by_me: !liked,
              like_count: nextCount,
            }
          : item
      )
    );
    if (!isSupabaseConfigured) return;

    try {
      if (liked) {
        const { error } = await supabase
          .from("likes")
          .delete()
          .eq("post_id", post.id)
          .eq("user_id", user.id);
        if (error) throw error;
      } else {
        const { error } = await (supabase.from("likes") as any).insert({
          post_id: post.id,
          user_id: user.id,
        });
        if (error) throw error;

        if (post.user_id && post.user_id !== user.id) {
          const { error: notificationError } = await (supabase as any).rpc(
            "create_notification_if_not_exists",
            {
              p_user_id: post.user_id,
              p_actor_id: user.id,
              p_type: "like",
              p_reference_id: post.id,
              p_content: "curtiu seu post",
            }
          );
          if (notificationError) {
            console.warn("[Like] notification fallback failed", notificationError);
          }
        }
      }
    } catch (error) {
      setPosts((prev) =>
        prev.map((item) =>
          item.id === post.id
            ? {
                ...item,
                liked_by_me: liked,
                like_count: (item.like_count ?? 0) + (liked ? 1 : -1),
              }
            : item
        )
      );
      toast.error("Não foi possível atualizar o like", (error as Error).message);
    }
  }

  async function toggleSave(post: Post) {
    if (!user) return toast.error("Faça login para salvar.");
    const saved = Boolean(post.saved_by_me);
    setPosts((prev) =>
      prev.map((item) => (item.id === post.id ? { ...item, saved_by_me: !saved } : item))
    );
    if (!isSupabaseConfigured) return;

    try {
      if (saved) {
        const { error } = await supabase
          .from("saved_posts")
          .delete()
          .eq("post_id", post.id)
          .eq("user_id", user.id);
        if (error) throw error;
      } else {
        const { error } = await (supabase.from("saved_posts") as any).insert({
          post_id: post.id,
          user_id: user.id,
        });
        if (error) throw error;
      }
      toast.success(saved ? "Removido dos salvos" : "Post salvo!");
    } catch (error) {
      setPosts((prev) =>
        prev.map((item) => (item.id === post.id ? { ...item, saved_by_me: saved } : item))
      );
      toast.error("Não foi possível salvar o post", (error as Error).message);
    }
  }

  async function addComment(post: Post, content: string) {
    if (!user) return toast.error("Faça login para comentar.");
    const trimmed = content.trim();
    if (!trimmed) return;

    setPosts((prev) =>
      prev.map((item) =>
        item.id === post.id
          ? { ...item, comment_count: (item.comment_count ?? 0) + 1 }
          : item
      )
    );
    if (!isSupabaseConfigured) return;

    try {
      const { data: commentData, error } = await (supabase.from("comments") as any)
        .insert({
          post_id: post.id,
          user_id: user.id,
          content: trimmed,
        })
        .select("id")
        .single();
      if (error) throw error;

      const commentId = (commentData as { id?: string } | null)?.id ?? post.id;

      if (post.user_id && post.user_id !== user.id) {
        const { error: notificationError } = await (supabase as any).rpc(
          "create_notification_if_not_exists",
          {
            p_user_id: post.user_id,
            p_actor_id: user.id,
            p_type: "comment",
            p_reference_id: commentId,
            p_content: "comentou no seu post",
          }
        );
        if (notificationError) {
          console.warn("[Comment] notification fallback failed", notificationError);
        }
      }

      toast.success("Comentário enviado!");
      await fetchPosts();
    } catch (error) {
      setPosts((prev) =>
        prev.map((item) =>
          item.id === post.id
            ? { ...item, comment_count: Math.max((item.comment_count ?? 0) - 1, 0) }
            : item
        )
      );
      toast.error("Não foi possível comentar", (error as Error).message);
    }
  }

  function removePost(postId: string) {
    setPosts((prev) => prev.filter((item) => item.id !== postId));
  }

  return {
    posts,
    loading,
    refetch: fetchPosts,
    toggleLike,
    toggleSave,
    addComment,
    removePost,
  };
}
