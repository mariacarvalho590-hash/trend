export type PostType = "text" | "image" | "video" | "challenge";
export type ChallengeStatus = "active" | "upcoming" | "completed";
export type MemberRole = "member" | "moderator" | "admin";
export type NotificationType =
  | "follow"
  | "like"
  | "comment"
  | "mention"
  | "reply"
  | "new_post";

export interface SocialLinks {
  instagram?: string;
  twitter?: string;
  tiktok?: string;
  youtube?: string;
  website?: string;
}

export interface Profile {
  id: string;
  user_id: string;
  username: string;
  full_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  location: string | null;
  social_links: SocialLinks | null;
  level: number;
  created_at: string;
  updated_at: string;
}

export interface Post {
  id: string;
  user_id: string;
  community_id: string | null;
  challenge_id: string | null;
  type: PostType;
  title: string | null;
  content: string | null;
  media_url: string | null;
  created_at: string;
  updated_at: string;
  // joined / aggregated
  author?: Profile;
  community?: Community | null;
  like_count?: number;
  comment_count?: number;
  liked_by_me?: boolean;
  saved_by_me?: boolean;
}

export interface Community {
  id: string;
  name: string;
  description: string | null;
  category: string;
  avatar_url: string | null;
  banner_url: string | null;
  rules: string | null;
  created_by: string;
  member_count: number;
  created_at: string;
  updated_at: string;
  joined_by_me?: boolean;
}

export interface Challenge {
  id: string;
  title: string;
  description: string | null;
  category: string;
  image_url: string | null;
  start_date: string;
  end_date: string;
  rules: string | null;
  prizes: string | null;
  status: ChallengeStatus;
  created_by: string;
  participant_count: number;
  created_at: string;
  updated_at: string;
  joined_by_me?: boolean;
}

export interface CommunityMember {
  id: string;
  community_id: string;
  user_id: string;
  role: MemberRole;
  joined_at: string;
}

export interface Comment {
  id: string;
  user_id: string;
  post_id: string;
  parent_id: string | null;
  content: string;
  created_at: string;
  updated_at: string;
  author?: Profile;
}

export interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  read: boolean;
  created_at: string;
}

export interface Conversation {
  user: Profile;
  last_message: Message;
  unread: number;
}

export interface Notification {
  id: string;
  user_id: string;
  actor_id: string | null;
  type: NotificationType;
  reference_id: string | null;
  content: string;
  read: boolean;
  created_at: string;
  actor_username?: string | null;
  actor_full_name?: string | null;
  actor_avatar_url?: string | null;
  actor?: Profile;
}
