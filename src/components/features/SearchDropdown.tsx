import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Search, Trophy, Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { STORAGE_BUCKETS } from "@/lib/constants";
import { publicUrl, supabase } from "@/lib/supabase";
import { initials, slugify } from "@/lib/utils";

interface SearchDropdownProps {
  value: string;
  onChange: (value: string) => void;
  onSelect?: (value: string) => void;
  placeholder?: string;
}

type SearchResult =
  | {
      type: "user";
      user_id: string;
      username: string;
      full_name: string | null;
      avatar_url: string | null;
    }
  | {
      type: "community";
      id: string;
      name: string;
      description: string | null;
      category: string | null;
      avatar_url: string | null;
    }
  | {
      type: "challenge";
      id: string;
      title: string;
      description: string | null;
      category: string | null;
      image_url: string | null;
    };

export function SearchDropdown({
  value,
  onChange,
  onSelect,
  placeholder = "Buscar usuários, comunidades ou desafios",
}: SearchDropdownProps) {
  const navigate = useNavigate();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    const query = value.trim();

    if (!query) {
      setResults([]);
      setIsOpen(false);
      return;
    }

    const searchAll = async () => {
      setLoading(true);
      try {
        const {
          data: { user: authUser },
        } = await supabase.auth.getUser();

        const [usersResponse, communitiesResponse, challengesResponse] = await Promise.all([
          supabase
            .from("users")
            .select("user_id, username, full_name, avatar_url")
            .or(`username.ilike.%${query}%,full_name.ilike.%${query}%`)
            .limit(6),
          supabase
            .from("communities")
            .select("id, name, description, category, avatar_url")
            .or(`name.ilike.%${query}%,description.ilike.%${query}%`)
            .limit(6),
          supabase
            .from("challenges")
            .select("id, title, description, category, image_url")
            .or(`title.ilike.%${query}%,description.ilike.%${query}%`)
            .limit(6),
        ]);

        if (usersResponse.error) throw usersResponse.error;
        if (communitiesResponse.error) throw communitiesResponse.error;
        if (challengesResponse.error) throw challengesResponse.error;

        const nextResults: SearchResult[] = [
          ...((usersResponse.data as Array<{ user_id: string; username: string; full_name: string | null; avatar_url: string | null }> | null) ?? [])
            .filter((user) => Boolean(user.username) && user.user_id !== authUser?.id)
            .map((user) => ({
              type: "user" as const,
              user_id: user.user_id,
              username: user.username,
              full_name: user.full_name,
              avatar_url: user.avatar_url,
            })),
          ...((communitiesResponse.data as Array<{ id: string; name: string; description: string | null; category: string | null; avatar_url: string | null }> | null) ?? [])
            .filter((community) => Boolean(community.name))
            .map((community) => ({
              type: "community" as const,
              id: community.id,
              name: community.name,
              description: community.description,
              category: community.category,
              avatar_url: community.avatar_url,
            })),
          ...((challengesResponse.data as Array<{ id: string; title: string; description: string | null; category: string | null; image_url: string | null }> | null) ?? [])
            .filter((challenge) => Boolean(challenge.title))
            .map((challenge) => ({
              type: "challenge" as const,
              id: challenge.id,
              title: challenge.title,
              description: challenge.description,
              category: challenge.category,
              image_url: challenge.image_url,
            })),
        ];

        setResults(nextResults);
        setIsOpen(nextResults.length > 0);
      } catch (error) {
        console.error("[SearchDropdown] search error", error);
        setResults([]);
        setIsOpen(false);
      } finally {
        setLoading(false);
      }
    };

    const timer = window.setTimeout(searchAll, 300);
    return () => window.clearTimeout(timer);
  }, [value]);

  function handleSelect(result: SearchResult) {
    setIsOpen(false);
    onSelect?.(result.type === "user" ? result.username : result.id);

    if (result.type === "user") {
      navigate(`/profile/${result.username}`);
      return;
    }

    if (result.type === "community") {
      navigate(`/community/${slugify(result.name)}`);
      return;
    }

    navigate(`/challenge/${result.id}`);
  }

  return (
    <div ref={dropdownRef} className="relative w-full">
      <div className="relative">
        <Search className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
        <input
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onFocus={() => value.trim() && results.length > 0 && setIsOpen(true)}
          placeholder={placeholder}
          className="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring flex h-10 w-full rounded-md border px-9 py-2 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
        />
        {loading && (
          <Loader2 className="text-muted-foreground absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin" />
        )}
      </div>

      {isOpen && results.length > 0 && (
        <div className="bg-background border-input absolute z-50 mt-1 w-full overflow-hidden rounded-md border shadow-lg">
          {results.map((result) => {
            if (result.type === "user") {
              const avatar = publicUrl(STORAGE_BUCKETS.avatars, result.avatar_url);
              return (
                <button
                  key={`user-${result.user_id}`}
                  type="button"
                  onClick={() => handleSelect(result)}
                  className="hover:bg-accent flex w-full items-center gap-3 px-3 py-2 text-left transition-colors"
                >
                  <Avatar className="size-9">
                    <AvatarImage src={avatar ?? undefined} />
                    <AvatarFallback>{initials(result.full_name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{result.full_name ?? result.username}</p>
                    <p className="text-muted-foreground truncate text-sm">@{result.username}</p>
                  </div>
                </button>
              );
            }

            if (result.type === "community") {
              return (
                <button
                  key={`community-${result.id}`}
                  type="button"
                  onClick={() => handleSelect(result)}
                  className="hover:bg-accent flex w-full items-center gap-3 px-3 py-2 text-left transition-colors"
                >
                  <div className="bg-muted flex size-9 items-center justify-center rounded-full">
                    <Users className="text-muted-foreground size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{result.name}</p>
                    <p className="text-muted-foreground truncate text-sm">Comunidade · {result.category ?? "Geral"}</p>
                  </div>
                </button>
              );
            }

            return (
              <button
                key={`challenge-${result.id}`}
                type="button"
                onClick={() => handleSelect(result)}
                className="hover:bg-accent flex w-full items-center gap-3 px-3 py-2 text-left transition-colors"
              >
                <div className="bg-muted flex size-9 items-center justify-center rounded-full">
                  <Trophy className="text-muted-foreground size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{result.title}</p>
                  <p className="text-muted-foreground truncate text-sm">Desafio · {result.category ?? "Geral"}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
