import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Spinner } from "@/components/ui/spinner";
import { ImageUpload } from "@/components/features/ImageUpload";
import { useAuthStore } from "@/store/auth";
import {
  isSupabaseConfigured,
  supabase,
  uploadFile,
} from "@/lib/supabase";
import { CATEGORIES, STORAGE_BUCKETS } from "@/lib/constants";
import { toast } from "@/store/toast";

export default function CreateCommunityPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [form, setForm] = useState({
    name: "",
    description: "",
    category: "",
    rules: "",
  });
  const [avatar, setAvatar] = useState<File | null>(null);
  const [banner, setBanner] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.category)
      return toast.error("Preencha nome e categoria.");

    if (!user || !isSupabaseConfigured) {
      toast.success("Comunidade criada! (demo)", "Conecte o Supabase para persistir.");
      navigate("/communities");
      return;
    }

    setLoading(true);
    try {
      let avatar_url: string | null = null;
      let banner_url: string | null = null;
      if (avatar)
        avatar_url = await uploadFile(
          STORAGE_BUCKETS.communityAvatars,
          user.id,
          avatar
        );
      if (banner)
        banner_url = await uploadFile(STORAGE_BUCKETS.banners, user.id, banner);

      const { data, error } = await (supabase.from("communities") as any)
        .insert({
          name: form.name,
          description: form.description || null,
          category: form.category,
          rules: form.rules || null,
          avatar_url,
          banner_url,
          created_by: user.id,
        })
        .select()
        .single();
      if (error) throw error;

      // criador entra como admin
      await (supabase.from("community_members") as any).insert({
        community_id: data.id,
        user_id: user.id,
        role: "admin",
      });

      toast.success("Comunidade criada! 🎉");
      navigate(`/communities/${data.id}`);
    } catch (err) {
      toast.error("Erro", (err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-6">
      <Card>
        <CardHeader>
          <CardTitle>Criar comunidade</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <ImageUpload label="Banner" onChange={setBanner} aspect="banner" />
            <ImageUpload label="Avatar" onChange={setAvatar} />

            <div className="grid gap-2">
              <Label>Nome *</Label>
              <Input
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="Ex: Devs do Brasil"
              />
            </div>

            <div className="grid gap-2">
              <Label>Categoria *</Label>
              <Select
                value={form.category}
                onValueChange={(v) => set("category", v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Descrição</Label>
              <Textarea
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder="Sobre o que é a comunidade?"
              />
            </div>

            <div className="grid gap-2">
              <Label>Regras</Label>
              <Textarea
                value={form.rules}
                onChange={(e) => set("rules", e.target.value)}
                placeholder="1. Seja respeitoso&#10;2. Sem spam"
              />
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
                {loading ? <Spinner /> : "Criar comunidade"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
