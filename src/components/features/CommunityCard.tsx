import { useEffect, useState, type MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { compactNumber, initials, slugify } from "@/lib/utils";
import { publicUrl, supabase } from "@/lib/supabase";
import { STORAGE_BUCKETS } from "@/lib/constants";
import { toast } from "@/store/toast";
import { useAuthStore } from "@/store/auth";
import type { Community } from "@/types";

export function CommunityCard({ community }: { community: Community }) {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [joined, setJoined] = useState(community.joined_by_me ?? false);
  const [count, setCount] = useState(community.member_count);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setJoined(community.joined_by_me ?? false);
    setCount(community.member_count);
  }, [community.joined_by_me, community.member_count]);

  async function toggleMembership() {
    if (!user) {
      toast.error("Faça login para participar desta comunidade");
      return;
    }

    setLoading(true);
    try {
      if (joined) {
        const { error } = await supabase
          .from("community_members")
          .delete()
          .eq("community_id", community.id)
          .eq("user_id", user.id);

        if (error) throw error;

        setJoined(false);
        setCount((c) => Math.max(c - 1, 0));
        toast.success("Você saiu da comunidade");
      } else {
        const { data: existing, error: existingError } = await supabase
          .from("community_members")
          .select("id")
          .eq("community_id", community.id)
          .eq("user_id", user.id)
          .maybeSingle();

        if (existingError) throw existingError;
        if (existing) {
          setJoined(true);
          toast.success("Você já faz parte da comunidade");
          return;
        }

        const { error } = await (supabase.from("community_members") as any).insert({
          community_id: community.id,
          user_id: user.id,
          role: "member",
        });

        if (error) throw error;

        setJoined(true);
        setCount((c) => c + 1);
        toast.success("Você entrou na comunidade!");
      }
    } catch (err) {
      toast.error("Não foi possível atualizar a participação", (err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  function navigateToCommunity(event?: MouseEvent<HTMLDivElement | HTMLButtonElement>) {
    event?.stopPropagation();
    navigate(`/community/${slugify(community.name)}`);
  }

  return (
    <Card
      className="overflow-hidden p-0 cursor-pointer transition-shadow hover:shadow-lg"
      onClick={navigateToCommunity}
    >
      <div className="brand-gradient h-20" />
      <CardContent className="-mt-8 flex flex-col gap-3 pb-5">
        <Avatar className="border-background size-16 border-4">
          <AvatarImage
            src={
              publicUrl(STORAGE_BUCKETS.communityAvatars, community.avatar_url) ??
              undefined
            }
          />
          <AvatarFallback>{initials(community.name)}</AvatarFallback>
        </Avatar>
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-semibold">{community.name}</h3>
            <Badge variant="secondary">{community.category}</Badge>
          </div>
          <p className="text-muted-foreground mt-1 line-clamp-2 text-sm">
            {community.description}
          </p>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground flex items-center gap-1 text-sm">
            <Users className="size-4" />
            {compactNumber(count)} membros
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={(event) => {
                event.stopPropagation();
                navigateToCommunity(event);
              }}
            >
              Ver detalhes
            </Button>
            <Button
              variant={joined ? "outline" : "brand"}
              size="sm"
              onClick={(event) => {
                event.stopPropagation();
                void toggleMembership();
              }}
              disabled={loading}
            >
              {joined ? "Sair" : "Participar"}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
