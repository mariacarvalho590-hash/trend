import { useState } from "react";
import { Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";
import { ImageUpload } from "./ImageUpload";
import { useAuthStore } from "@/store/auth";
import {
  isSupabaseConfigured,
  supabase,
  uploadFile,
} from "@/lib/supabase";
import { BIO_MAX, SOCIAL_FIELDS, STORAGE_BUCKETS } from "@/lib/constants";
import { toast } from "@/store/toast";
import type { Profile, SocialLinks } from "@/types";

export function EditProfileDialog({
  profile,
  onSaved,
}: {
  profile: Profile;
  onSaved: (p: Profile) => void;
}) {
  const { user, setProfile } = useAuthStore();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fullName, setFullName] = useState(profile.full_name ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [location, setLocation] = useState(profile.location ?? "");
  const [social, setSocial] = useState<SocialLinks>(
    profile.social_links ?? {}
  );
  const [avatar, setAvatar] = useState<File | null>(null);
  const [banner, setBanner] = useState<File | null>(null);

  async function save() {
    setLoading(true);
    try {
      const patch: Partial<Profile> = {
        full_name: fullName,
        bio,
        location,
        social_links: social,
      };

      if (user && isSupabaseConfigured) {
        if (avatar)
          patch.avatar_url = await uploadFile(
            STORAGE_BUCKETS.avatars,
            user.id,
            avatar
          );
        if (banner)
          patch.banner_url = await uploadFile(
            STORAGE_BUCKETS.banners,
            user.id,
            banner
          );
        const { data, error } = await (supabase.from("users") as any)
          .update(patch)
          .eq("user_id", user.id)
          .select()
          .single();
        if (error) throw error;
        setProfile(data as Profile);
        onSaved(data as Profile);
      } else {
        const merged = { ...profile, ...patch } as Profile;
        onSaved(merged);
      }

      toast.success("Perfil atualizado!");
      setOpen(false);
    } catch (err) {
      toast.error("Erro", (err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Edit className="size-4" /> Editar perfil
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar perfil</DialogTitle>
          <DialogDescription>
            O nome de usuário não pode ser alterado.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <ImageUpload label="Banner" onChange={setBanner} aspect="banner" />
          <ImageUpload label="Avatar" onChange={setAvatar} />

          <div className="grid gap-2">
            <Label>Nome de usuário</Label>
            <Input value={profile.username} disabled />
          </div>

          <div className="grid gap-2">
            <Label>Nome completo</Label>
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label>Bio</Label>
            <Textarea
              value={bio}
              onChange={(e) => setBio(e.target.value.slice(0, BIO_MAX))}
            />
            <span className="text-muted-foreground text-right text-xs">
              {bio.length}/{BIO_MAX}
            </span>
          </div>

          <div className="grid gap-2">
            <Label>Localização</Label>
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>

          <div className="grid gap-3">
            <Label>Links sociais</Label>
            {SOCIAL_FIELDS.map((f) => (
              <Input
                key={f.key}
                placeholder={`${f.label} — ${f.placeholder}`}
                value={(social as Record<string, string>)[f.key] ?? ""}
                onChange={(e) =>
                  setSocial((s) => ({ ...s, [f.key]: e.target.value }))
                }
              />
            ))}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button variant="brand" onClick={save} disabled={loading}>
            {loading ? <Spinner /> : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
