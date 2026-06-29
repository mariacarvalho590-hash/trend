import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Bookmark,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Share2,
  Trash2,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn, compactNumber, initials, timeAgo } from "@/lib/utils";
import { publicUrl, supabase } from "@/lib/supabase";
import { STORAGE_BUCKETS } from "@/lib/constants";
import { toast } from "@/store/toast";
import type { Comment, Post } from "@/types";

interface Props {
  post: Post;
  onLike?: (p: Post) => void;
  onSave?: (p: Post) => void;
  onComment?: (p: Post, content: string) => Promise<void> | void;
  onDelete?: (postId: string) => void;
}

/** Renderiza conteúdo destacando @menções e #hashtags. */
function RichText({ text }: { text: string }) {
  const parts = text.split(/(@\w+|#\w+)/g);
  return (
    <p className="whitespace-pre-wrap text-sm leading-relaxed">
      {parts.map((part, i) => {
        if (part.startsWith("@"))
          return (
            <Link
              key={i}
              to={`/profile/${part.slice(1)}`}
              className="text-primary font-medium hover:underline"
            >
              {part}
            </Link>
          );
        if (part.startsWith("#"))
          return (
            <span key={i} className="text-[#06B6D4] font-medium">
              {part}
            </span>
          );
        return part;
      })}
    </p>
  );
}

export function PostCard({ post, onLike, onSave, onComment, onDelete }: Props) {
  const [showCommentComposer, setShowCommentComposer] = useState(false);
  const [commentDraft, setCommentDraft] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentCount, setCommentCount] = useState(post.comment_count ?? 0);
  const [loadingComments, setLoadingComments] = useState(false);
  const [deleting, setDeleting] = useState(false);

  function share() {
    const url = `${window.location.origin}/post/${post.id}`;
    navigator.clipboard?.writeText(url);
    toast.success("Link copiado!", "Compartilhe onde quiser.");
  }

  async function loadComments() {
    if (!post.id) return;
    setLoadingComments(true);
    try {
      const { data: commentsData, error: commentsError } = await (supabase.from("comments") as any)
        .select("id,user_id,post_id,parent_id,content,created_at,updated_at")
        .eq("post_id", post.id)
        .order("created_at", { ascending: true });

      if (commentsError) throw commentsError;

      const rows = (commentsData ?? []) as Array<{
        id: string;
        user_id: string;
        post_id: string;
        parent_id: string | null;
        content: string;
        created_at: string;
        updated_at: string;
      }>;

      const authorIds = Array.from(new Set(rows.map((row) => row.user_id).filter(Boolean)));
      let authorMap = new Map<string, any>();

      if (authorIds.length > 0) {
        const { data: profilesData, error: profilesError } = await supabase
          .from("users")
          .select("user_id,username,full_name,avatar_url")
          .in("user_id", authorIds);

        if (!profilesError) {
          authorMap = new Map((profilesData ?? []).map((profile: any) => [profile.user_id, profile]));
        }
      }

      const mapped = rows.map((row) => {
        const authorProfile = authorMap.get(row.user_id);
        return {
          ...row,
          author: authorProfile
            ? {
                id: authorProfile.user_id ?? row.user_id,
                user_id: authorProfile.user_id ?? row.user_id,
                username: authorProfile.username ?? "",
                full_name: authorProfile.full_name ?? "",
                bio: null,
                avatar_url: authorProfile.avatar_url ?? null,
                banner_url: null,
                location: null,
                social_links: null,
                level: 1,
                created_at: row.created_at,
                updated_at: row.updated_at,
              }
            : undefined,
        } as Comment;
      });

      setComments(mapped);
      setCommentCount(mapped.length);
    } catch (error) {
      toast.error("Erro ao carregar comentários", (error as Error).message);
    } finally {
      setLoadingComments(false);
    }
  }

  useEffect(() => {
    void loadComments();
  }, [post.id]);

  async function handleCommentSubmit(event: FormEvent) {
    event.preventDefault();
    if (!commentDraft.trim()) return;
    setSubmittingComment(true);
    try {
      await onComment?.(post, commentDraft.trim());
      setCommentDraft("");
      setShowCommentComposer(false);
      setCommentCount((value) => value + 1);
      await loadComments();
    } finally {
      setSubmittingComment(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm("Tem certeza que deseja apagar este post?")) return;

    setDeleting(true);
    try {
      const { error } = await supabase.from("posts").delete().eq("id", post.id);
      if (error) throw error;

      const { error: notificationsError } = await (supabase.from("notifications") as any)
        .delete()
        .eq("reference_id", post.id)
        .in("type", ["like", "comment"]);

      if (notificationsError) {
        console.warn("[PostCard] failed to clear related notifications", notificationsError);
      }

      onDelete?.(post.id);
      toast.success("Post apagado!", "O conteúdo foi removido.");
    } catch (error) {
      toast.error("Erro ao apagar post", (error as Error).message);
    } finally {
      setDeleting(false);
    }
  }

  const avatar = publicUrl(STORAGE_BUCKETS.avatars, post.author?.avatar_url);

  return (
    <Card className="gap-4 overflow-hidden p-4">
      <div className="flex items-start gap-3">
        <Link to={`/profile/${post.author?.username}`}>
          <Avatar>
            <AvatarImage src={avatar ?? undefined} />
            <AvatarFallback>{initials(post.author?.full_name)}</AvatarFallback>
          </Avatar>
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <Link
              to={`/profile/${post.author?.username}`}
              className="truncate font-semibold hover:underline"
            >
              {post.author?.full_name}
            </Link>
            <span className="text-muted-foreground text-sm">
              @{post.author?.username}
            </span>
            <span className="text-muted-foreground text-sm">·</span>
            <span className="text-muted-foreground text-sm">
              {timeAgo(post.created_at)}
            </span>
          </div>
          {post.community && (
            <Badge variant="outline" className="mt-1">
              {post.community.name}
            </Badge>
          )}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-8" aria-label="Mais opções">
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={handleDelete} disabled={deleting} className="text-red-600">
              <Trash2 className="mr-2 size-4" />
              {deleting ? "Apagando..." : "Apagar"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {post.title && <h3 className="font-semibold">{post.title}</h3>}
      {post.content && <RichText text={post.content} />}

      {post.media_url && post.type === "image" && (
        <img
          src={publicUrl(STORAGE_BUCKETS.posts, post.media_url) ?? post.media_url}
          alt=""
          className="max-h-[480px] w-full rounded-lg border object-cover"
        />
      )}
      {post.media_url && post.type === "video" && (
        <video
          src={post.media_url}
          controls
          className="max-h-[480px] w-full rounded-lg border"
        />
      )}

      <div className="text-muted-foreground flex flex-col gap-3">
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              "gap-1.5",
              post.liked_by_me && "text-red-500 hover:text-red-500"
            )}
            onClick={() => onLike?.(post)}
          >
            <Heart className={cn("size-4", post.liked_by_me && "fill-current")} />
            {compactNumber(post.like_count ?? 0)}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5"
            onClick={() => setShowCommentComposer((value) => !value)}
          >
            <MessageCircle className="size-4" />
            {compactNumber(commentCount)}
          </Button>
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={share}>
            <Share2 className="size-4" />
            Compartilhar
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className={cn("ml-auto", post.saved_by_me && "text-primary")}
            onClick={() => onSave?.(post)}
          >
            <Bookmark className={cn("size-4", post.saved_by_me && "fill-current")} />
          </Button>
        </div>

        {loadingComments ? (
          <div className="text-muted-foreground text-sm">Carregando comentários...</div>
        ) : comments.length > 0 ? (
          <div className="space-y-2 rounded-lg border p-3">
            {comments.map((comment) => (
              <div key={comment.id} className="flex gap-2">
                <Avatar className="size-8">
                  <AvatarImage src={publicUrl(STORAGE_BUCKETS.avatars, comment.author?.avatar_url) ?? undefined} />
                  <AvatarFallback>{initials(comment.author?.full_name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">
                      {comment.author?.full_name ?? comment.author?.username ?? "Usuário"}
                    </span>
                    <span className="text-muted-foreground text-xs">
                      {timeAgo(comment.created_at)}
                    </span>
                  </div>
                  <p className="text-sm">{comment.content}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-muted-foreground rounded-lg border border-dashed p-3 text-sm">
            Nenhum comentário ainda.
          </div>
        )}

        {showCommentComposer && (
          <form onSubmit={handleCommentSubmit} className="space-y-2">
            <Textarea
              value={commentDraft}
              onChange={(event) => setCommentDraft(event.target.value)}
              placeholder="Escreva um comentário..."
              className="min-h-20 resize-none"
            />
            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                variant="brand"
                disabled={!commentDraft.trim() || submittingComment}
              >
                {submittingComment ? "Enviando..." : "Comentar"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </Card>
  );
}
