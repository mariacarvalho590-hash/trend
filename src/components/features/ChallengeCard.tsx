import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarDays, Trophy, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { compactNumber, deriveChallengeStatus } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import { toast } from "@/store/toast";
import type { Challenge, ChallengeStatus } from "@/types";

const statusMap: Record<
  ChallengeStatus,
  { label: string; variant: "default" | "secondary" | "outline" }
> = {
  active: { label: "Ativo", variant: "default" },
  upcoming: { label: "Em breve", variant: "secondary" },
  completed: { label: "Encerrado", variant: "outline" },
};

export function ChallengeCard({ challenge, onParticipate }: { challenge: Challenge; onParticipate?: () => void }) {
  const [joined, setJoined] = useState(challenge.joined_by_me ?? false);
  const [count, setCount] = useState(challenge.participant_count);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const derivedStatus = deriveChallengeStatus(challenge.start_date, challenge.end_date, challenge.status);
  const s = statusMap[derivedStatus];
  const isCompleted = derivedStatus === "completed";

  useEffect(() => {
    setJoined(challenge.joined_by_me ?? false);
    setCount(challenge.participant_count);
  }, [challenge.joined_by_me, challenge.participant_count]);

  async function join() {
    if (isCompleted || joined) return;

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      toast.error("Faça login para participar");
      return;
    }

    setLoading(true);

    try {
      const { error } = await (supabase.from("challenge_participants") as any).insert({
        challenge_id: challenge.id,
        user_id: user.id,
      });

      if (error) throw error;

      setJoined(true);
      setCount((c) => c + 1);
      toast.success("Inscrição confirmada! 🎉");
      if (onParticipate) onParticipate();
    } catch (error) {
      toast.error("Erro ao participar", (error as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="overflow-hidden p-0">
      <div className="brand-gradient relative flex h-32 items-center justify-center">
        <Trophy className="size-12 text-white/80" />
        <Badge variant={s.variant} className="absolute right-3 top-3">
          {s.label}
        </Badge>
      </div>
      <CardContent className="flex flex-col gap-3 py-5">
        <div>
          <Badge variant="brand" className="mb-2">
            {challenge.category}
          </Badge>
          <h3 className="text-lg font-semibold">{challenge.title}</h3>
          <p className="text-muted-foreground mt-1 line-clamp-2 text-sm">
            {challenge.description}
          </p>
        </div>
        <div className="text-muted-foreground flex items-center gap-4 text-sm">
          <span className="flex items-center gap-1">
            <Users className="size-4" />
            {compactNumber(count)}
          </span>
          <span className="flex items-center gap-1">
            <CalendarDays className="size-4" />
            {new Date(challenge.end_date).toLocaleDateString("pt-BR")}
          </span>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => navigate(`/challenges/${challenge.id}`)}
          >
            Ver detalhes
          </Button>
          <Button
            variant={joined ? "outline" : "brand"}
            size="sm"
            className="flex-1"
            disabled={isCompleted || joined || loading}
            onClick={join}
          >
            {isCompleted
              ? "Encerrado"
              : joined
                ? "Participando"
                : loading
                  ? "Carregando..."
                  : "Participar"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
