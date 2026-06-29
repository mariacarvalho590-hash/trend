import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ImageUpload } from "@/components/features/ImageUpload";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuthStore } from "@/store/auth";
import { toast } from "@/store/toast";
import { isSupabaseConfigured, supabase, uploadFile } from "@/lib/supabase";
import { POST_MAX, STORAGE_BUCKETS } from "@/lib/constants";

interface CreatePostModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPostCreated?: () => void | Promise<void>;
}

export function CreatePostModal({
  open,
  onOpenChange,
  onPostCreated,
}: CreatePostModalProps) {
  const { user } = useAuthStore();
  const [content, setContent] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [communityId, setCommunityId] = useState("none");
  const [challengeId, setChallengeId] = useState("none");
  const [communities, setCommunities] = useState<any[]>([]);
  const [challenges, setChallenges] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;

    async function loadOptions() {
      if (!isSupabaseConfigured) {
        setCommunities([]);
        setChallenges([]);
        return;
      }

      try {
        const [{ data: communitiesData }, { data: challengesData }] = await Promise.all([
          supabase.from("communities").select("id,name").order("member_count", { ascending: false }).limit(50),
          supabase.from("challenges").select("id,title").eq("status", "active").limit(50),
        ]);

        setCommunities((communitiesData as any) ?? []);
        setChallenges((challengesData as any) ?? []);
      } catch {
        setCommunities([]);
        setChallenges([]);
      }
    }

    void loadOptions();
  }, [open]);

  async function handleSubmit() {
    if (!content.trim()) {
      toast.error("Escreva algo para publicar.");
      return;
    }

    if (!user || !isSupabaseConfigured) {
      toast.info("Modo demo", "Conecte o Supabase para publicar de verdade.");
      onOpenChange(false);
      return;
    }

    setLoading(true);
    try {
      let media_url: string | null = null;
      if (image) {
        media_url = await uploadFile(STORAGE_BUCKETS.posts, user.id, image);
      }

      const { error } = await (supabase.from("posts") as any).insert({
        user_id: user.id,
        type: image ? "image" : "text",
        content: content.trim(),
        media_url,
        community_id: communityId === "none" ? null : communityId,
        challenge_id: challengeId === "none" ? null : challengeId,
      });

      if (error) throw error;

      toast.success("Post publicado! 🚀");
      setContent("");
      setImage(null);
      setCommunityId("none");
      setChallengeId("none");
      onOpenChange(false);
      window.dispatchEvent(new Event("posts:changed"));
      await onPostCreated?.();
    } catch (error) {
      toast.error("Erro ao publicar", (error as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Criar post</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="grid gap-2">
            <Label>Conteúdo</Label>
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value.slice(0, POST_MAX))}
              placeholder="Compartilhe algo com sua comunidade"
              className="min-h-28"
            />
            <span className="text-muted-foreground text-right text-xs">
              {content.length}/{POST_MAX}
            </span>
          </div>

          <ImageUpload label="Imagem (opcional)" onChange={setImage} aspect="banner" />

          <div className="grid gap-2">
            <Label>Comunidade (opcional)</Label>
            <Select value={communityId} onValueChange={setCommunityId}>
              <SelectTrigger>
                <SelectValue placeholder="Seu perfil" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Seu perfil</SelectItem>
                {communities.map((community) => (
                  <SelectItem key={community.id} value={community.id}>
                    {community.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label>Desafio (opcional)</Label>
            <Select value={challengeId} onValueChange={setChallengeId}>
              <SelectTrigger>
                <SelectValue placeholder="Nenhum" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Nenhum</SelectItem>
                {challenges.map((challenge) => (
                  <SelectItem key={challenge.id} value={challenge.id}>
                    {challenge.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="button" variant="brand" onClick={handleSubmit} disabled={loading}>
            {loading ? "Publicando..." : "Publicar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
