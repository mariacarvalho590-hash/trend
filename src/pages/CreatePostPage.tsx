import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Spinner } from "@/components/ui/spinner";
import { ImageUpload } from "@/components/features/ImageUpload";
import { useAuthStore } from "@/store/auth";
import {
  isSupabaseConfigured,
  supabase,
  uploadFile,
} from "@/lib/supabase";
import { POST_MAX, STORAGE_BUCKETS } from "@/lib/constants";
import { toast } from "@/store/toast";
import type { PostType } from "@/types";

export default function CreatePostPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [type, setType] = useState<PostType>("text");
  const [content, setContent] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [community, setCommunity] = useState<string>("none");
  const [communitiesList, setCommunitiesList] = useState<any[]>([]);
  const [loadingCommunities, setLoadingCommunities] = useState(true);

  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim() && type === "text")
      return toast.error("Escreva algo para publicar.");

    if (!user || !isSupabaseConfigured) {
      toast.info("Modo demo", "Conecte o Supabase para publicar de verdade.");
      navigate("/feed");
      return;
    }

    setLoading(true);
    try {
      let media_url: string | null = null;
      if (type === "image" && image) {
        media_url = await uploadFile(STORAGE_BUCKETS.posts, user.id, image);
      }
      if (type === "video") media_url = videoUrl;

      const { error } = await (supabase.from("posts") as any).insert({
        user_id: user.id,
        type,
        content: content.trim() || null,
        media_url,
        community_id: community === "none" ? null : community,
      });
      if (error) throw error;
      toast.success("Post publicado! 🚀");
      navigate("/feed");
    } catch (err) {
      toast.error("Erro ao publicar", (err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    (async () => {
      setLoadingCommunities(true);
      if (!isSupabaseConfigured) {
        setCommunitiesList([]);
        setLoadingCommunities(false);
        return;
      }
      try {
        const { data } = await supabase
          .from("communities")
          .select("id,name")
          .order("member_count", { ascending: false })
          .limit(100);
        setCommunitiesList((data as any) ?? []);
      } catch (e) {
        setCommunitiesList([]);
      } finally {
        setLoadingCommunities(false);
      }
    })();
  }, []);

  return (
    <div className="mx-auto max-w-xl px-4 py-6">
      <Card>
        <CardHeader>
          <CardTitle>Criar post</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <Tabs value={type} onValueChange={(v) => setType(v as PostType)}>
              <TabsList className="w-full">
                <TabsTrigger value="text" className="flex-1">
                  Texto
                </TabsTrigger>
                <TabsTrigger value="image" className="flex-1">
                  Imagem
                </TabsTrigger>
                <TabsTrigger value="video" className="flex-1">
                  Vídeo
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="grid gap-2">
              <Label>Conteúdo</Label>
              <Textarea
                value={content}
                onChange={(e) =>
                  setContent(e.target.value.slice(0, POST_MAX))
                }
                placeholder="Compartilhe algo... use @menções e #hashtags"
                className="min-h-28"
              />
              <span className="text-muted-foreground text-right text-xs">
                {content.length}/{POST_MAX}
              </span>
            </div>

            {type === "image" && (
              <ImageUpload label="Imagem" onChange={setImage} aspect="banner" />
            )}

            {type === "video" && (
              <div className="grid gap-2">
                <Label>URL do vídeo</Label>
                <Input
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
            )}

            <div className="grid gap-2">
              <Label>Publicar em (opcional)</Label>
              <Select value={community} onValueChange={setCommunity}>
                <SelectTrigger>
                  <SelectValue placeholder="Seu perfil" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Seu perfil</SelectItem>
                  {loadingCommunities ? (
                    <SelectItem value="loading">Carregando...</SelectItem>
                  ) : communitiesList.length === 0 ? (
                    <SelectItem value="none">Nenhuma comunidade</SelectItem>
                  ) : (
                    communitiesList.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate(-1)}
              >
                Cancelar
              </Button>
              <Button type="submit" variant="brand" disabled={loading}>
                {loading ? <Spinner /> : "Publicar"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

