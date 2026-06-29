export const APP_NAME = "TrendHub";
export const APP_SLOGAN = "Conecte-se, crie e inspire-se";

export const CATEGORIES = [
  "Arte",
  "Música",
  "Vídeos Curtos",
  "Memes",
  "Tecnologia",
  "Educação",
  "Jogos",
  "Saúde",
  "Moda",
  "Gastronomia",
  "Viagens",
  "Ciência",
  "Negócios",
  "Impacto Social",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const STORAGE_BUCKETS = {
  avatars: "avatars",
  banners: "banners",
  posts: "posts",
  communityAvatars: "community_avatars",
} as const;

export const POST_MAX = 500;
export const BIO_MAX = 150;

export const SOCIAL_FIELDS = [
  { key: "instagram", label: "Instagram", placeholder: "@usuario" },
  { key: "twitter", label: "Twitter / X", placeholder: "@usuario" },
  { key: "tiktok", label: "TikTok", placeholder: "@usuario" },
  { key: "youtube", label: "YouTube", placeholder: "URL do canal" },
  { key: "website", label: "Website", placeholder: "https://..." },
] as const;
