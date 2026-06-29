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
import type { ChallengeStatus } from "@/types";

export default function CreateChallengePage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "",
    start_date: "",
    end_date: "",
    rules: "",
    prizes: "",
  });
  const [image, setImage] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  function computeStatus(): ChallengeStatus {
    const now = Date.now();
    const start = new Date(form.start_date).getTime();
    const end = new Date(form.end_date).getTime();
    if (now < start) return "upcoming";
    if (now > end) return "completed";
    return "active";
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title || !form.category || !form.start_date || !form.end_date)
      return toast.error("Preencha título, categoria e datas.");

    const start = new Date(form.start_date).getTime();
    const end = new Date(form.end_date).getTime();
    const now = Date.now();

    if (Number.isNaN(start) || Number.isNaN(end)) {
      return toast.error("Datas inválidas. Use um formato de data correto.");
    }

    if (start >= end) {
      return toast.error("A data de início deve ser anterior à data de término.");
    }

    if (start < now) {
      return toast.error("A data de início não pode estar no passado.");
    }

    if (!user || !isSupabaseConfigured) {
      toast.success("Desafio criado! (demo)", "Conecte o Supabase para persistir.");
      navigate("/challenges");
      return;
    }

    setLoading(true);
    try {
      let image_url: string | null = null;
      if (image)
        image_url = await uploadFile(STORAGE_BUCKETS.posts, user.id, image);

      const { data, error } = await (supabase.from("challenges") as any)
        .insert({
          title: form.title,
          description: form.description || null,
          category: form.category,
          start_date: form.start_date,
          end_date: form.end_date,
          rules: form.rules || null,
          prizes: form.prizes || null,
          image_url,
          status: computeStatus(),
          created_by: user.id,
        })
        .select()
        .single();
      if (error) throw error;
      toast.success("Desafio criado! 🏆");
      navigate(`/challenges/${data.id}`);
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
          <CardTitle>Criar desafio</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <ImageUpload label="Imagem do desafio" onChange={setImage} aspect="banner" />

            <div className="grid gap-2">
              <Label>Título *</Label>
              <Input
                value={form.title}
                onChange={(e) => set("title", e.target.value)}
                placeholder="Ex: 30 Dias de Código"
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
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Início *</Label>
                <Input
                  type="date"
                  value={form.start_date}
                  onChange={(e) => set("start_date", e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label>Fim *</Label>
                <Input
                  type="date"
                  value={form.end_date}
                  onChange={(e) => set("end_date", e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label>Regras</Label>
              <Textarea
                value={form.rules}
                onChange={(e) => set("rules", e.target.value)}
                placeholder="Use a hashtag #seudesafio..."
              />
            </div>

            <div className="grid gap-2">
              <Label>Prêmios</Label>
              <Textarea
                value={form.prizes}
                onChange={(e) => set("prizes", e.target.value)}
                placeholder="🥇 ... 🥈 ... 🥉 ..."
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
                {loading ? <Spinner /> : "Criar desafio"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
