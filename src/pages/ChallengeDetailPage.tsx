import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  CalendarDays,
  Crown,
  Edit,
  Gift,
  ScrollText,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuthStore } from "@/store/auth";
import { compactNumber, deriveChallengeStatus, initials } from "@/lib/utils";
import { supabase, isSupabaseConfigured, publicUrl } from "@/lib/supabase";
import { STORAGE_BUCKETS } from "@/lib/constants";
import { EmptyState } from "@/components/features/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/store/toast";
import type { Challenge, Profile } from "@/types";

interface Participant {
  id: string;
  challenge_id: string;
  user_id: string;
  joined_at: string;
  profile: Profile;
  points?: number | null;
}

export default function ChallengeDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(true);
  const [isJoining, setIsJoining] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const joined = Boolean(
    user && participants.some((participant) => participant.user_id === user.id)
  );

  async function loadChallengeDetail() {
    setLoading(true);
    if (!id || !isSupabaseConfigured) {
      setChallenge(null);
      setParticipants([]);
      setLoading(false);
      return;
    }

    try {
      const { data: challengeData, error: challengeError } = await supabase
        .from("challenges")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (challengeError) throw challengeError;
      if (!challengeData) {
        toast.error("Desafio não encontrado");
        setChallenge(null);
        setParticipants([]);
        return;
      }

      setChallenge(challengeData as Challenge);

      const { data: participantRows, error: participantError } = await supabase
        .from("challenge_participants")
        .select("id,challenge_id,user_id,joined_at")
        .eq("challenge_id", id)
        .order("joined_at", { ascending: true });

      if (participantError) throw participantError;

      const rows = (participantRows ?? []) as Array<{
        id: string;
        challenge_id: string;
        user_id: string;
        joined_at: string;
      }>;

      if (!rows.length) {
        setParticipants([]);
        return;
      }

      const userIds = Array.from(new Set(rows.map((row) => row.user_id)));

      const { data: usersData, error: usersError } = await supabase
        .from("users")
        .select("user_id,username,full_name,avatar_url")
        .in("user_id", userIds);

      if (usersError) throw usersError;

      const userMap = new Map(
        ((usersData ?? []) as Profile[]).map((profile) => [profile.user_id, profile])
      );

      const validParticipants = rows
        .map((row) => {
          const profile = userMap.get(row.user_id);
          if (!profile) return null;
          return {
            ...row,
            profile,
            points: null,
          } as Participant;
        })
        .filter((participant): participant is Participant => participant !== null);

      setParticipants(validParticipants);
    } catch (error) {
      toast.error("Erro ao carregar desafio", (error as Error).message);
      setChallenge(null);
      setParticipants([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadChallengeDetail();
  }, [id]);

  async function handleJoinChallenge() {
    if (!challenge || !user) {
      toast.error("Faça login para participar do desafio");
      return;
    }

    if (joined) {
      toast.info("Você já participa deste desafio");
      return;
    }

    setIsJoining(true);

    try {
      const { error } = await (supabase.from("challenge_participants") as any).insert({
        challenge_id: challenge.id,
        user_id: user.id,
      });

      if (error) {
        if (error.message.toLowerCase().includes("unique")) {
          toast.info("Você já participa deste desafio");
        } else {
          throw error;
        }
      } else {
        setChallenge((current) =>
          current ? { ...current, participant_count: current.participant_count + 1 } : current
        );
        toast.success("Inscrição confirmada! 🎉");
        await loadChallengeDetail();
      }
    } catch (error) {
      toast.error("Erro ao participar do desafio", (error as Error).message);
    } finally {
      setIsJoining(false);
    }
  }

  const challengeImage = publicUrl(STORAGE_BUCKETS.posts, challenge?.image_url);

  const isCreator = Boolean(challenge && user?.id === challenge.created_by);

  async function handleDeleteChallenge() {
    if (!challenge || !user) return;

    const confirmed = window.confirm(
      `Tem certeza que deseja apagar o desafio "${challenge.title}"?\n\nEssa ação não pode ser desfeita.`
    );

    if (!confirmed) return;

    setIsDeleting(true);
    try {
      const { error } = await supabase
        .from("challenges")
        .delete()
        .eq("id", challenge.id)
        .eq("created_by", user.id);

      if (error) throw error;

      toast.success("Desafio apagado! 🗑️");
      navigate("/challenges");
    } catch (error) {
      toast.error("Erro ao apagar desafio", (error as Error).message);
    } finally {
      setIsDeleting(false);
    }
  }

  const header = (
    <div className="mb-4 flex items-center justify-between gap-4">
      <div>
        <Badge variant="brand" className="mb-2">
          {challenge?.category ?? "Desafio"}
        </Badge>
        <h1 className="text-2xl font-bold">{challenge?.title ?? "Carregando..."}</h1>
        <p className="text-muted-foreground mt-1">{challenge?.description}</p>
      </div>
      {isCreator && (
        <div className="flex gap-1">
          <Button variant="outline" size="icon" title="Editar">
            <Edit className="size-4" />
          </Button>
          <Button
            variant="destructive"
            size="icon"
            title="Deletar"
            onClick={handleDeleteChallenge}
            disabled={isDeleting}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
      ) : !challenge ? (
        <EmptyState
          icon={Trophy}
          title="Desafio não encontrado"
          description="Verifique se o desafio existe ou tente novamente mais tarde."
        />
      ) : (
        <>
          <Card className="overflow-hidden p-0">
            {challengeImage ? (
              <div className="relative h-56">
                <img
                  src={challengeImage}
                  alt={challenge.title}
                  className="h-full w-full object-cover"
                />
                <Badge className="absolute right-4 top-4">{challenge.status}</Badge>
              </div>
            ) : (
              <div className="brand-gradient relative flex h-40 items-center justify-center">
                <Trophy className="size-16 text-white/80" />
                <Badge className="absolute right-4 top-4">{challenge.status}</Badge>
              </div>
            )}
            <CardContent className="flex flex-col gap-4 py-6">
              {header}

              <div className="text-muted-foreground flex flex-wrap gap-4 text-sm">
                <span className="flex items-center gap-1">
                  <Users className="size-4" />
                  {compactNumber(challenge.participant_count)} participantes
                </span>
                <span className="flex items-center gap-1">
                  <CalendarDays className="size-4" />
                  {new Date(challenge.start_date).toLocaleDateString("pt-BR")} –
                  {new Date(challenge.end_date).toLocaleDateString("pt-BR")}
                </span>
              </div>

              <Button
                variant={joined ? "outline" : "brand"}
                disabled={deriveChallengeStatus(challenge.start_date, challenge.end_date, challenge.status) === "completed" || isJoining}
                onClick={handleJoinChallenge}
              >
                {deriveChallengeStatus(challenge.start_date, challenge.end_date, challenge.status) === "completed"
                  ? "Encerrado"
                  : isJoining
                  ? "Carregando..."
                  : joined
                  ? "Participando"
                  : "Participar"}
              </Button>
            </CardContent>
          </Card>

          <Tabs defaultValue="ranking" className="mt-6">
            <TabsList className="mb-4">
              <TabsTrigger value="ranking">
                <Crown className="size-4" /> Ranking
              </TabsTrigger>
              <TabsTrigger value="rules">
                <ScrollText className="size-4" /> Regras
              </TabsTrigger>
              <TabsTrigger value="prizes">
                <Gift className="size-4" /> Prêmios
              </TabsTrigger>
            </TabsList>

            <TabsContent value="ranking">
              <Card>
                <CardContent className="flex flex-col gap-2 py-4">
                  {participants.length === 0 ? (
                    <EmptyState
                      icon={Users}
                      title="Nenhum participante ainda. Seja o primeiro!"
                      description="Participe para aparecer no ranking deste desafio."
                    />
                  ) : (
                    participants.map((participant, index) => (
                      <div
                        key={participant.id}
                        className="flex items-center gap-3 rounded-lg p-2 hover:bg-muted"
                      >
                        <span
                          className={
                            "w-6 text-center font-bold " +
                            (index === 0
                              ? "text-yellow-500"
                              : index === 1
                              ? "text-slate-400"
                              : index === 2
                              ? "text-amber-700"
                              : "text-muted-foreground")
                          }
                        >
                          {index + 1}
                        </span>
                        <Avatar className="size-9">
                          <AvatarFallback>
                            {initials(participant.profile.full_name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <p className="font-medium">{participant.profile.full_name}</p>
                          <p className="text-muted-foreground text-xs">
                            @{participant.profile.username}
                          </p>
                          <p className="text-muted-foreground text-xs">
                            Participou em {new Date(participant.joined_at).toLocaleDateString("pt-BR")}
                          </p>
                        </div>
                        {typeof participant.points === "number" ? (
                          <span className="text-primary font-semibold">
                            {participant.points} pts
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-sm">
                            Sem pontos definidos
                          </span>
                        )}
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="rules">
              <Card>
                <CardHeader>
                  <CardTitle>Regras</CardTitle>
                </CardHeader>
                <CardContent>
                  <pre className="text-muted-foreground whitespace-pre-wrap font-sans text-sm">
                    {challenge.rules}
                  </pre>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="prizes">
              <Card>
                <CardHeader>
                  <CardTitle>Prêmios</CardTitle>
                </CardHeader>
                <CardContent>
                  <pre className="text-muted-foreground whitespace-pre-wrap font-sans text-sm">
                    {challenge.prizes}
                  </pre>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
