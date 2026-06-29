import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CommunityCard } from "@/components/features/CommunityCard";
import { EmptyState } from "@/components/features/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { CATEGORIES } from "@/lib/constants";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { toast } from "@/store/toast";
import { useAuthStore } from "@/store/auth";
import type { Community } from "@/types";

export default function CommunitiesPage() {
  const navigate = useNavigate();
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);
  const [cat, setCat] = useState<string | null>(null);
  const { user, profile } = useAuthStore();
  const currentUserId = user?.id ?? profile?.user_id ?? null;

  async function attachJoinedState(communities: Community[]) {
    if (!currentUserId || communities.length === 0) return communities;

    const communityIds = communities.map((community) => community.id);
    const { data: memberRows, error: memberError } = await supabase
      .from("community_members")
      .select("community_id")
      .eq("user_id", currentUserId)
      .in("community_id", communityIds);

    if (memberError) {
      console.warn("[CommunitiesPage] failed to fetch community membership state", memberError);
      return communities;
    }

    const joinedSet = new Set((memberRows ?? []).map((row: any) => row.community_id));
    return communities.map((community) => ({
      ...community,
      joined_by_me: joinedSet.has(community.id),
    }));
  }

  useEffect(() => {
    (async () => {
      setLoading(true);
      if (!isSupabaseConfigured) {
        setCommunities([]);
        setLoading(false);
        return;
      }
      try {
        const { data, error } = await supabase
          .from("communities")
          .select("*")
          .order("member_count", { ascending: false });
        if (error) throw error;

        const loaded = (data as Community[]) ?? [];
        setCommunities(await attachJoinedState(loaded));
      } catch (e) {
        setCommunities([]);
        toast.error("Erro ao carregar comunidades", (e as Error).message);
      } finally {
        setLoading(false);
      }
    })();
  }, [currentUserId]);

  const filtered = cat
    ? communities.filter((c) => c.category === cat)
    : communities;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Comunidades</h1>
        <Button variant="brand" onClick={() => navigate("/communities/new")}>
          <Plus className="size-4" /> Criar
        </Button>
      </div>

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

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-52 w-full rounded-xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Nenhuma comunidade ainda"
          description="Seja o primeiro a criar uma comunidade nesta categoria."
          action={{
            label: "Criar comunidade",
            onClick: () => navigate("/communities/new"),
          }}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filtered.map((c) => (
            <CommunityCard key={c.id} community={c} />
          ))}
        </div>
      )}
    </div>
  );
}
