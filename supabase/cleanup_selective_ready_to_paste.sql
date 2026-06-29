-- TrendHub: Cleanup seletivo pronto para colar no Supabase SQL Editor
-- ATENÇÃO: Faça backup antes de executar. Este script remove dados órfãos (notificações, mensagens,
-- posts, etc.). Primeiro execute a seção "PREVIEW" para ver quantas linhas serão afetadas.

-- ==========================
-- PREVIEW: contagens que serão afetadas
-- Execute primeiro para revisar os impactos.
-- ==========================
SELECT 'notifications_orphan' AS item, count(*) FROM public.notifications n
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = n.user_id)
   OR (n.actor_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM auth.users a WHERE a.id = n.actor_id));

SELECT 'messages_orphan' AS item, count(*) FROM public.messages m
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = m.sender_id)
   OR NOT EXISTS (SELECT 1 FROM auth.users v WHERE v.id = m.receiver_id);

SELECT 'posts_orphan' AS item, count(*) FROM public.posts p
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p.user_id);

SELECT 'comments_orphan' AS item, count(*) FROM public.comments c
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = c.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.posts p WHERE p.id = c.post_id);

SELECT 'likes_orphan' AS item, count(*) FROM public.likes l
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = l.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.posts p WHERE p.id = l.post_id);

SELECT 'community_members_orphan' AS item, count(*) FROM public.community_members cm
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = cm.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.communities c WHERE c.id = cm.community_id);

SELECT 'follows_orphan' AS item, count(*) FROM public.follows f
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = f.follower_id)
   OR NOT EXISTS (SELECT 1 FROM auth.users v WHERE v.id = f.following_id);

SELECT 'challenge_participants_orphan' AS item, count(*) FROM public.challenge_participants cp
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = cp.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.challenges ch WHERE ch.id = cp.challenge_id);

SELECT 'saved_posts_orphan' AS item, count(*) FROM public.saved_posts sp
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = sp.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.posts p WHERE p.id = sp.post_id);

SELECT 'communities_by_missing_creator' AS item, count(*) FROM public.communities c
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = c.created_by);

-- ==========================
-- CLEAN: execução (coloque as queries abaixo dentro de uma transação)
-- 1) Para simular sem aplicar: rode BEGIN; <blocos abaixo>; ROLLBACK;
-- 2) Para aplicar: rode BEGIN; <blocos abaixo>; COMMIT;
-- ==========================

BEGIN;

-- Notifications órfãs
DELETE FROM public.notifications n
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = n.user_id)
   OR (n.actor_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM auth.users a WHERE a.id = n.actor_id));

-- Messages órfãs
DELETE FROM public.messages m
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = m.sender_id)
   OR NOT EXISTS (SELECT 1 FROM auth.users v WHERE v.id = m.receiver_id);

-- Posts com autor inexistente
DELETE FROM public.posts p
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p.user_id);

-- Comentários órfãos
DELETE FROM public.comments c
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = c.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.posts p WHERE p.id = c.post_id);

-- Likes órfãos
DELETE FROM public.likes l
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = l.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.posts p WHERE p.id = l.post_id);

-- Community members órfãos
DELETE FROM public.community_members cm
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = cm.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.communities c WHERE c.id = cm.community_id);

-- Follows órfãos
DELETE FROM public.follows f
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = f.follower_id)
   OR NOT EXISTS (SELECT 1 FROM auth.users v WHERE v.id = f.following_id);

-- Challenge participants órfãos
DELETE FROM public.challenge_participants cp
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = cp.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.challenges ch WHERE ch.id = cp.challenge_id);

-- Saved posts órfãos
DELETE FROM public.saved_posts sp
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = sp.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.posts p WHERE p.id = sp.post_id);

-- Comunidades criadas por usuários inexistentes (opcional)
-- CUIDADO: isto remove comunidades e todos os dependentes com ON DELETE CASCADE
DELETE FROM public.communities c
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = c.created_by);

-- Option: nullify invalid foreign keys instead of deleting
UPDATE public.posts p
SET community_id = NULL
WHERE p.community_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM public.communities c WHERE c.id = p.community_id);

COMMIT;

-- ==========================
-- FIM
-- Cole tudo no SQL Editor e execute passo a passo (primeiro PREVIEW, depois CLEAN).
-- ==========================
