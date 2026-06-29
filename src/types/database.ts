/**
 * Tipos do banco de dados Supabase (gerados manualmente a partir do schema).
 * Para regenerar a partir do projeto real:
 *   npx supabase gen types typescript --project-id <ref> > src/types/database.ts
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

interface Timestamps {
  created_at: string;
  updated_at: string;
}

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          user_id: string;
          username: string;
          full_name: string | null;
          bio: string | null;
          avatar_url: string | null;
          banner_url: string | null;
          location: string | null;
          social_links: Json | null;
          level: number;
        } & Timestamps;
        Insert: Partial<Database["public"]["Tables"]["users"]["Row"]> & {
          user_id: string;
          username: string;
        };
        Update: Partial<Database["public"]["Tables"]["users"]["Row"]>;
        Relationships: [];
      };
      posts: {
        Row: {
          id: string;
          user_id: string;
          community_id: string | null;
          challenge_id: string | null;
          type: string;
          title: string | null;
          content: string | null;
          media_url: string | null;
        } & Timestamps;
        Insert: Partial<Database["public"]["Tables"]["posts"]["Row"]> & {
          user_id: string;
          type: string;
        };
        Update: Partial<Database["public"]["Tables"]["posts"]["Row"]>;
        Relationships: [];
      };
      communities: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          category: string;
          avatar_url: string | null;
          banner_url: string | null;
          rules: string | null;
          created_by: string;
          member_count: number;
        } & Timestamps;
        Insert: Partial<Database["public"]["Tables"]["communities"]["Row"]> & {
          name: string;
          category: string;
          created_by: string;
        };
        Update: Partial<Database["public"]["Tables"]["communities"]["Row"]>;
        Relationships: [];
      };
      challenges: {
        Row: {
          id: string;
          title: string;
          description: string | null;
          category: string;
          image_url: string | null;
          start_date: string;
          end_date: string;
          rules: string | null;
          prizes: string | null;
          status: string;
          created_by: string;
          participant_count: number;
        } & Timestamps;
        Insert: Partial<Database["public"]["Tables"]["challenges"]["Row"]> & {
          title: string;
          category: string;
          start_date: string;
          end_date: string;
          created_by: string;
        };
        Update: Partial<Database["public"]["Tables"]["challenges"]["Row"]>;
        Relationships: [];
      };
      community_members: {
        Row: {
          id: string;
          community_id: string;
          user_id: string;
          role: string;
          joined_at: string;
        };
        Insert: Partial<
          Database["public"]["Tables"]["community_members"]["Row"]
        > & { community_id: string; user_id: string };
        Update: Partial<
          Database["public"]["Tables"]["community_members"]["Row"]
        >;
        Relationships: [];
      };
      follows: {
        Row: {
          id: string;
          follower_id: string;
          following_id: string;
          created_at: string;
        };
        Insert: { follower_id: string; following_id: string };
        Update: Partial<Database["public"]["Tables"]["follows"]["Row"]>;
        Relationships: [];
      };
      likes: {
        Row: {
          id: string;
          user_id: string;
          post_id: string;
          created_at: string;
        };
        Insert: { user_id: string; post_id: string };
        Update: Partial<Database["public"]["Tables"]["likes"]["Row"]>;
        Relationships: [];
      };
      comments: {
        Row: {
          id: string;
          user_id: string;
          post_id: string;
          parent_id: string | null;
          content: string;
        } & Timestamps;
        Insert: {
          user_id: string;
          post_id: string;
          content: string;
          parent_id?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["comments"]["Row"]>;
        Relationships: [];
      };
      messages: {
        Row: {
          id: string;
          sender_id: string;
          receiver_id: string;
          content: string;
          read: boolean;
          created_at: string;
        };
        Insert: {
          sender_id: string;
          receiver_id: string;
          content: string;
          read?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["messages"]["Row"]>;
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          actor_id: string | null;
          type: string;
          reference_id: string | null;
          content: string;
          read: boolean;
          created_at: string;
        };
        Insert: {
          user_id: string;
          type: string;
          content: string;
          actor_id?: string | null;
          reference_id?: string | null;
          read?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["notifications"]["Row"]>;
        Relationships: [];
      };
      challenge_participants: {
        Row: {
          id: string;
          challenge_id: string;
          user_id: string;
          post_id: string | null;
          joined_at: string;
        };
        Insert: {
          challenge_id: string;
          user_id: string;
          post_id?: string | null;
        };
        Update: Partial<
          Database["public"]["Tables"]["challenge_participants"]["Row"]
        >;
        Relationships: [];
      };
      saved_posts: {
        Row: {
          id: string;
          user_id: string;
          post_id: string;
          saved_at: string;
        };
        Insert: { user_id: string; post_id: string };
        Update: Partial<Database["public"]["Tables"]["saved_posts"]["Row"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
