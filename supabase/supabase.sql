-- =====================================================================
-- TrendHub — Schema completo do Supabase
-- "Conecte-se, crie e inspire-se"
-- ---------------------------------------------------------------------
-- Como usar:
--   1. Abra o painel do Supabase > SQL Editor
--   2. Cole TODO este arquivo e clique em "Run"
--   3. (Auth) Em Authentication > Providers > Email, DESMARQUE
--      "Confirm email" para testes.
--   4. (Opcional) Em Authentication > Providers, habilite Google.
-- =====================================================================

-- Extensões
create extension if not exists "pgcrypto";

-- =====================================================================
-- 1. TABELAS
-- =====================================================================

-- 1.1 users (perfil) ---------------------------------------------------
create table if not exists public.users (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null unique references auth.users(id) on delete cascade,
  username    text not null unique,
  full_name   text,
  bio         text check (char_length(bio) <= 150),
  avatar_url  text,
  banner_url  text,
  location    text,
  social_links jsonb default '{}'::jsonb,
  level       int  not null default 1,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 1.2 communities ------------------------------------------------------
create table if not exists public.communities (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  description  text,
  category     text not null,
  avatar_url   text,
  banner_url   text,
  rules        text,
  created_by   uuid not null references auth.users(id) on delete cascade,
  member_count int not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- 1.3 challenges -------------------------------------------------------
create table if not exists public.challenges (
  id                uuid primary key default gen_random_uuid(),
  title             text not null,
  description       text,
  category          text not null,
  image_url         text,
  start_date        timestamptz not null,
  end_date          timestamptz not null,
  rules             text,
  prizes            text,
  status            text not null default 'upcoming'
                    check (status in ('active','upcoming','completed')),
  created_by        uuid not null references auth.users(id) on delete cascade,
  participant_count int not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- 1.4 posts ------------------------------------------------------------
create table if not exists public.posts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  community_id uuid references public.communities(id) on delete set null,
  challenge_id uuid references public.challenges(id) on delete set null,
  type         text not null default 'text'
               check (type in ('text','image','video','challenge')),
  title        text,
  content      text check (char_length(content) <= 500),
  media_url    text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- 1.5 community_members ------------------------------------------------
create table if not exists public.community_members (
  id           uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  role         text not null default 'member'
               check (role in ('member','moderator','admin')),
  joined_at    timestamptz not null default now(),
  unique (community_id, user_id)
);

-- 1.6 follows ----------------------------------------------------------
create table if not exists public.follows (
  id           uuid primary key default gen_random_uuid(),
  follower_id  uuid not null references auth.users(id) on delete cascade,
  following_id uuid not null references auth.users(id) on delete cascade,
  created_at   timestamptz not null default now(),
  unique (follower_id, following_id),
  check (follower_id <> following_id)
);

-- 1.7 likes ------------------------------------------------------------
create table if not exists public.likes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  post_id    uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, post_id)
);

-- 1.8 comments ---------------------------------------------------------
create table if not exists public.comments (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  post_id    uuid not null references public.posts(id) on delete cascade,
  parent_id  uuid references public.comments(id) on delete cascade,
  content    text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 1.9 messages ---------------------------------------------------------
create table if not exists public.messages (
  id          uuid primary key default gen_random_uuid(),
  sender_id   uuid not null references auth.users(id) on delete cascade,
  receiver_id uuid not null references auth.users(id) on delete cascade,
  content     text not null,
  read        boolean not null default false,
  created_at  timestamptz not null default now()
);

-- 1.10 notifications ---------------------------------------------------
create table if not exists public.notifications (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  actor_id     uuid references auth.users(id) on delete cascade,
  type         text not null
               check (type in ('follow','like','comment','mention','reply','new_post')),
  reference_id uuid,
  content      text not null,
  read         boolean not null default false,
  created_at   timestamptz not null default now()
);

-- 1.11 challenge_participants -----------------------------------------
create table if not exists public.challenge_participants (
  id           uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  post_id      uuid references public.posts(id) on delete set null,
  joined_at    timestamptz not null default now(),
  unique (challenge_id, user_id)
);

-- 1.12 saved_posts -----------------------------------------------------
create table if not exists public.saved_posts (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null references auth.users(id) on delete cascade,
  post_id  uuid not null references public.posts(id) on delete cascade,
  saved_at timestamptz not null default now(),
  unique (user_id, post_id)
);

-- Índices úteis
create index if not exists idx_posts_created   on public.posts (created_at desc);
create index if not exists idx_posts_user      on public.posts (user_id);
create index if not exists idx_posts_community on public.posts (community_id);
create index if not exists idx_comments_post   on public.comments (post_id);
create index if not exists idx_likes_post      on public.likes (post_id);
create index if not exists idx_notif_user      on public.notifications (user_id, read);
create index if not exists idx_messages_pair   on public.messages (sender_id, receiver_id);

-- =====================================================================
-- 2. FUNÇÕES E TRIGGERS
-- =====================================================================

-- 2.1 updated_at automático
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end; $$;

do $$
declare t text;
begin
  foreach t in array array['users','posts','communities','challenges','comments']
  loop
    execute format(
      'drop trigger if exists trg_updated_%1$s on public.%1$s;
       create trigger trg_updated_%1$s before update on public.%1$s
       for each row execute function public.set_updated_at();', t);
  end loop;
end $$;

-- 2.2 Cria perfil automaticamente ao registrar usuário
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_username text;
  v_full_name text;
begin
  v_username := coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1));
  v_full_name := coalesce(trim(new.raw_user_meta_data->>'full_name'), v_username);

  insert into public.users (user_id, username, full_name)
  values (
    new.id,
    v_username,
    v_full_name
  )
  on conflict (user_id) do update
    set username = excluded.username,
        full_name = excluded.full_name,
        updated_at = now();

  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2.3 Contadores de membros / participantes
create or replace function public.bump_member_count()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    update public.communities set member_count = member_count + 1
      where id = new.community_id;
  elsif tg_op = 'DELETE' then
    update public.communities set member_count = greatest(member_count - 1, 0)
      where id = old.community_id;
  end if;
  return null;
end; $$;

drop trigger if exists trg_member_count on public.community_members;
create trigger trg_member_count
  after insert or delete on public.community_members
  for each row execute function public.bump_member_count();

create or replace function public.bump_participant_count()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    update public.challenges set participant_count = participant_count + 1
      where id = new.challenge_id;
  elsif tg_op = 'DELETE' then
    update public.challenges set participant_count = greatest(participant_count - 1, 0)
      where id = old.challenge_id;
  end if;
  return null;
end; $$;

drop trigger if exists trg_participant_count on public.challenge_participants;
create trigger trg_participant_count
  after insert or delete on public.challenge_participants
  for each row execute function public.bump_participant_count();

-- 2.4 Notificações automáticas para interações
create or replace function public.create_notification(
  p_user_id uuid,
  p_actor_id uuid,
  p_type text,
  p_reference_id uuid,
  p_content text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifications (user_id, actor_id, type, reference_id, content)
  values (p_user_id, p_actor_id, p_type, p_reference_id, p_content);
end; $$;

create or replace function public.create_notification_if_not_exists(
  p_user_id uuid,
  p_actor_id uuid,
  p_type text,
  p_reference_id uuid,
  p_content text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.notifications
    where user_id = p_user_id
      and actor_id = p_actor_id
      and type = p_type
      and reference_id = p_reference_id
  ) then
    insert into public.notifications (user_id, actor_id, type, reference_id, content)
    values (p_user_id, p_actor_id, p_type, p_reference_id, p_content);
  end if;
end; $$;

create or replace function public.create_follow_notification()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.follower_id <> new.following_id then
    perform public.create_notification_if_not_exists(
      new.following_id,
      new.follower_id,
      'follow',
      new.id,
      'começou a seguir você'
    );
  end if;
  return new;
end; $$;

create or replace function public.notify_on_follow()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  return public.create_follow_notification();
end; $$;

drop trigger if exists on_follow_notification on public.follows;
create trigger on_follow_notification
  after insert on public.follows
  for each row execute function public.notify_on_follow();

-- duplicate follow trigger removed to prevent double notifications

create or replace function public.create_like_notification()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  post_owner uuid;
begin
  select user_id into post_owner from public.posts where id = new.post_id;

  if post_owner is not null and post_owner <> new.user_id then
    perform public.create_notification_if_not_exists(
      post_owner,
      new.user_id,
      'like',
      new.post_id,
      'curtiu seu post'
    );
  end if;

  return new;
end; $$;

drop trigger if exists on_like_notification on public.likes;
drop trigger if exists trg_like_notification on public.likes;
create trigger on_like_notification
after insert on public.likes
for each row execute function public.create_like_notification();

create or replace function public.notify_on_comment()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  post_owner uuid;
begin
  select user_id into post_owner from public.posts where id = new.post_id;
  if post_owner is not null and post_owner <> new.user_id then
    perform public.create_notification_if_not_exists(
      post_owner,
      new.user_id,
      case when new.parent_id is null then 'comment' else 'reply' end,
      new.id,
      case when new.parent_id is null then 'comentou no seu post' else 'respondeu ao seu comentário' end
    );
  end if;
  return new;
end; $$;

drop trigger if exists trg_comment_notification on public.comments;
create trigger trg_comment_notification
  after insert on public.comments
  for each row execute function public.notify_on_comment();

create or replace function public.notify_on_message()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.sender_id <> new.receiver_id then
    perform public.create_notification(
      new.receiver_id,
      new.sender_id,
      'mention',
      new.id,
      'enviou uma mensagem'
    );
  end if;
  return new;
end; $$;

drop trigger if exists trg_message_notification on public.messages;
create trigger trg_message_notification
  after insert on public.messages
  for each row execute function public.notify_on_message();

create or replace function public.get_notifications_for_user(p_user_id uuid)
returns table (
  id uuid,
  user_id uuid,
  actor_id uuid,
  type text,
  reference_id uuid,
  content text,
  read boolean,
  created_at timestamptz,
  actor_username text,
  actor_full_name text,
  actor_avatar_url text
)
language sql
security definer
set search_path = public
as $$
  select
    n.id,
    n.user_id,
    n.actor_id,
    n.type,
    n.reference_id,
    n.content,
    n.read,
    n.created_at,
    u.username as actor_username,
    u.full_name as actor_full_name,
    u.avatar_url as actor_avatar_url
  from public.notifications n
  left join public.users u on n.actor_id = u.user_id
  where n.user_id = p_user_id
  order by n.created_at desc;
$$;

grant execute on function public.get_notifications_for_user(uuid) to authenticated;

-- =====================================================================
-- 3. ROW LEVEL SECURITY
-- =====================================================================
alter table public.users                  enable row level security;
alter table public.posts                  enable row level security;
alter table public.communities            enable row level security;
alter table public.challenges             enable row level security;
alter table public.community_members      enable row level security;
alter table public.follows                enable row level security;
alter table public.likes                  enable row level security;
alter table public.comments               enable row level security;
alter table public.messages               enable row level security;
alter table public.notifications          enable row level security;
alter table public.challenge_participants enable row level security;
alter table public.saved_posts            enable row level security;

-- Helper: políticas "públicas para leitura, dono para escrita".
-- users ----------------------------------------------------------------
drop policy if exists users_select on public.users;
create policy users_select on public.users for select using (true);
drop policy if exists users_insert on public.users;
create policy users_insert on public.users for insert
  with check (auth.uid() = user_id);
drop policy if exists users_update on public.users;
create policy users_update on public.users for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- posts ----------------------------------------------------------------
drop policy if exists posts_select on public.posts;
create policy posts_select on public.posts for select using (true);
drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts for insert
  with check (auth.uid() = user_id);
drop policy if exists posts_update on public.posts;
create policy posts_update on public.posts for update
  using (auth.uid() = user_id);
drop policy if exists posts_delete on public.posts;
create policy posts_delete on public.posts for delete
  using (auth.uid() = user_id);

-- communities ----------------------------------------------------------
drop policy if exists comm_select on public.communities;
create policy comm_select on public.communities for select using (true);
drop policy if exists comm_insert on public.communities;
create policy comm_insert on public.communities for insert
  with check (auth.uid() = created_by);
drop policy if exists comm_update on public.communities;
create policy comm_update on public.communities for update
  using (auth.uid() = created_by);
drop policy if exists comm_delete on public.communities;
create policy comm_delete on public.communities for delete
  using (auth.uid() = created_by);

-- challenges -----------------------------------------------------------
drop policy if exists chal_select on public.challenges;
create policy chal_select on public.challenges for select using (true);
drop policy if exists chal_insert on public.challenges;
create policy chal_insert on public.challenges for insert
  with check (auth.uid() = created_by);
drop policy if exists chal_update on public.challenges;
create policy chal_update on public.challenges for update
  using (auth.uid() = created_by);
drop policy if exists chal_delete on public.challenges;
create policy chal_delete on public.challenges for delete
  using (auth.uid() = created_by);

-- community_members ----------------------------------------------------
drop policy if exists cm_select on public.community_members;
create policy cm_select on public.community_members for select using (true);
drop policy if exists cm_insert on public.community_members;
create policy cm_insert on public.community_members for insert
  with check (auth.uid() = user_id);
drop policy if exists cm_delete on public.community_members;
create policy cm_delete on public.community_members for delete
  using (auth.uid() = user_id);

-- follows --------------------------------------------------------------
drop policy if exists follows_select on public.follows;
create policy follows_select on public.follows for select using (true);
drop policy if exists follows_insert on public.follows;
create policy follows_insert on public.follows for insert
  with check (auth.uid() = follower_id);
drop policy if exists follows_delete on public.follows;
create policy follows_delete on public.follows for delete
  using (auth.uid() = follower_id);

-- likes ----------------------------------------------------------------
drop policy if exists likes_select on public.likes;
create policy likes_select on public.likes for select using (true);
drop policy if exists likes_insert on public.likes;
create policy likes_insert on public.likes for insert
  with check (auth.uid() = user_id);
drop policy if exists likes_delete on public.likes;
create policy likes_delete on public.likes for delete
  using (auth.uid() = user_id);

-- comments -------------------------------------------------------------
drop policy if exists comments_select on public.comments;
create policy comments_select on public.comments for select using (true);
drop policy if exists comments_insert on public.comments;
create policy comments_insert on public.comments for insert
  with check (auth.uid() = user_id);
drop policy if exists comments_update on public.comments;
create policy comments_update on public.comments for update
  using (auth.uid() = user_id);
drop policy if exists comments_delete on public.comments;
create policy comments_delete on public.comments for delete
  using (auth.uid() = user_id);

-- messages (privado entre remetente e destinatário) --------------------
drop policy if exists msg_select on public.messages;
create policy msg_select on public.messages for select
  using (auth.uid() = sender_id or auth.uid() = receiver_id);
drop policy if exists msg_insert on public.messages;
create policy msg_insert on public.messages for insert
  with check (auth.uid() = sender_id);
drop policy if exists msg_update on public.messages;
create policy msg_update on public.messages for update
  using (auth.uid() = receiver_id);  -- marcar como lida

-- notifications --------------------------------------------------------
drop policy if exists notif_select on public.notifications;
create policy notif_select on public.notifications for select
  using (auth.uid() = user_id);
drop policy if exists notif_insert on public.notifications;
create policy notif_insert on public.notifications for insert
  with check (true);
drop policy if exists notif_update on public.notifications;
create policy notif_update on public.notifications for update
  using (auth.uid() = user_id);

-- challenge_participants ----------------------------------------------
drop policy if exists cp_select on public.challenge_participants;
create policy cp_select on public.challenge_participants for select using (true);
drop policy if exists cp_insert on public.challenge_participants;
create policy cp_insert on public.challenge_participants for insert
  with check (auth.uid() = user_id);
drop policy if exists cp_delete on public.challenge_participants;
create policy cp_delete on public.challenge_participants for delete
  using (auth.uid() = user_id);

-- saved_posts (privado do dono) ---------------------------------------
drop policy if exists saved_select on public.saved_posts;
create policy saved_select on public.saved_posts for select
  using (auth.uid() = user_id);
drop policy if exists saved_insert on public.saved_posts;
create policy saved_insert on public.saved_posts for insert
  with check (auth.uid() = user_id);
drop policy if exists saved_delete on public.saved_posts;
create policy saved_delete on public.saved_posts for delete
  using (auth.uid() = user_id);

-- =====================================================================
-- 4. STORAGE BUCKETS (públicos)
-- =====================================================================
insert into storage.buckets (id, name, public)
values
  ('avatars',           'avatars',           true),
  ('banners',           'banners',           true),
  ('posts',             'posts',             true),
  ('community_avatars', 'community_avatars', true)
on conflict (id) do nothing;

-- Políticas de storage: leitura pública, escrita apenas em pasta do usuário
do $$
declare b text;
begin
  foreach b in array array['avatars','banners','posts','community_avatars']
  loop
    execute format(
      'drop policy if exists "%1$s_read" on storage.objects;
       create policy "%1$s_read" on storage.objects for select
         using (bucket_id = %1$L);', b);
    execute format(
      'drop policy if exists "%1$s_insert" on storage.objects;
       create policy "%1$s_insert" on storage.objects for insert to authenticated
         with check (bucket_id = %1$L and (storage.foldername(name))[1] = auth.uid()::text);', b);
    execute format(
      'drop policy if exists "%1$s_update" on storage.objects;
       create policy "%1$s_update" on storage.objects for update to authenticated
         using (bucket_id = %1$L and (storage.foldername(name))[1] = auth.uid()::text);', b);
    execute format(
      'drop policy if exists "%1$s_delete" on storage.objects;
       create policy "%1$s_delete" on storage.objects for delete to authenticated
         using (bucket_id = %1$L and (storage.foldername(name))[1] = auth.uid()::text);', b);
  end loop;
end $$;

-- =====================================================================
-- 5. REALTIME (mensagens, notificações, posts)
-- =====================================================================
do $$
begin
  begin
    alter publication supabase_realtime add table public.messages;
  exception when others then null; end;
  begin
    alter publication supabase_realtime add table public.notifications;
  exception when others then null; end;
  begin
    alter publication supabase_realtime add table public.posts;
  exception when others then null; end;
end $$;

-- Fim do schema TrendHub.
