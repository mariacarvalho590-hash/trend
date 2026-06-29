import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ChallengeCard } from "@/components/features/ChallengeCard";
import { EmptyState } from "@/components/features/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { toast } from "@/store/toast";
import { deriveChallengeStatus } from "@/lib/utils";
import type { Challenge } from "@/types";


export default function ChallengesPage() {
  const navigate = useNavigate();
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState(true);

  async function fetchChallenges() {
    setLoading(true);
    if (!isSupabaseConfigured) {
      setChallenges([]);
      setLoading(false);
      return;
    }

    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;

      const { data, error } = await supabase
        .from("challenges")
        .select("id,title,description,category,image_url,start_date,end_date,status,participant_count,created_by,created_at,updated_at")
        .order("created_at", { ascending: false });

      if (error) throw error;

      const rows = ((data as Challenge[] | null) ?? []).filter((challenge) => Boolean(challenge.id));

      if (authData?.user?.id && rows.length > 0) {
        const { data: participationData, error: participationError } = await supabase
          .from("challenge_participants")
          .select("challenge_id")
          .eq("user_id", authData.user.id);

        if (participationError) throw participationError;

        const participantChallengeIds = new Set(
          ((participationData ?? []) as Array<{ challenge_id: string }>).map((item) => item.challenge_id)
        );

        const rowsWithParticipation = rows.map((challenge) => ({
          ...challenge,
          joined_by_me: participantChallengeIds.has(challenge.id),
        }));

        setChallenges(rowsWithParticipation);
        console.debug("[ChallengesPage] loaded challenges with participation", rowsWithParticipation);
      } else {
        setChallenges(rows);
        if (!authData?.user?.id) {
          console.debug("[ChallengesPage] no authenticated user, not checking participation");
        }
      }

      if (rows.length === 0) {
        console.info("[ChallengesPage] no challenges returned from Supabase");
      }
    } catch (e) {
      console.error("[ChallengesPage] load challenges error", e);
      setChallenges([]);
      toast.error("Erro ao carregar desafios", (e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchChallenges();
  }, []);

  const { activeChallenges, upcomingChallenges, completedChallenges } = useMemo(() => {
    const active: Challenge[] = [];
    const upcoming: Challenge[] = [];
    const completed: Challenge[] = [];

    for (const challenge of challenges) {
      const status = deriveChallengeStatus(challenge.start_date, challenge.end_date, challenge.status);

      if (status === "active") {
        active.push(challenge);
      } else if (status === "upcoming") {
        upcoming.push(challenge);
      } else {
        completed.push(challenge);
      }
    }

    return { activeChallenges: active, upcomingChallenges: upcoming, completedChallenges: completed };
  }, [challenges]);

  const handleParticipate = () => {
    void fetchChallenges();
  };

  const grid = (list: Challenge[]) =>
    list.length === 0 ? (
      <EmptyState
        icon={Trophy}
        title="Nenhum desafio aqui"
        description="Crie o primeiro desafio e engaje a comunidade."
        action={{
          label: "Criar desafio",
          onClick: () => navigate("/challenges/new"),
        }}
      />
    ) : (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((c) => (
          <ChallengeCard key={c.id} challenge={c} onParticipate={handleParticipate} />
        ))}
      </div>
    );

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Desafios</h1>
        <Button variant="brand" onClick={() => navigate("/challenges/new")}>
          <Plus className="size-4" /> Criar
        </Button>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-72 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <Tabs defaultValue="active">
          <TabsList className="mb-4">
            <TabsTrigger value="active">Ativos</TabsTrigger>
            <TabsTrigger value="upcoming">Em breve</TabsTrigger>
            <TabsTrigger value="completed">Encerrados</TabsTrigger>
          </TabsList>
          <TabsContent value="active">{grid(activeChallenges)}</TabsContent>
          <TabsContent value="upcoming">
            {grid(upcomingChallenges)}
          </TabsContent>
          <TabsContent value="completed">
            {grid(completedChallenges)}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
