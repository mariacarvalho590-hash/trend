-- TrendHub: Enforce valid references — pronto para colar no Supabase SQL Editor
-- Objetivo: garantir que todas as entidades referenciem usuários/criadores válidos.
-- ATENÇÃO: sempre faça backup antes de executar.

-- ==========================
-- PREVIEW: contagens de registros inválidos
-- Execute primeiro para revisar o impacto.
-- ==========================
SELECT 'notifications_invalid' AS item, count(*) FROM public.notifications n
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = n.user_id)
   OR (n.actor_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM auth.users a WHERE a.id = n.actor_id));

SELECT 'messages_invalid' AS item, count(*) FROM public.messages m
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = m.sender_id)
   OR NOT EXISTS (SELECT 1 FROM auth.users v WHERE v.id = m.receiver_id);

SELECT 'follows_invalid' AS item, count(*) FROM public.follows f
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = f.follower_id)
   OR NOT EXISTS (SELECT 1 FROM auth.users v WHERE v.id = f.following_id);

SELECT 'likes_invalid_user_or_post' AS item, count(*) FROM public.likes l
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = l.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.posts p WHERE p.id = l.post_id);

SELECT 'comments_invalid_user_or_post' AS item, count(*) FROM public.comments c
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = c.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.posts p WHERE p.id = c.post_id);

SELECT 'saved_posts_invalid' AS item, count(*) FROM public.saved_posts sp
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = sp.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.posts p WHERE p.id = sp.post_id);

SELECT 'community_members_invalid' AS item, count(*) FROM public.community_members cm
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = cm.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.communities c WHERE c.id = cm.community_id);

SELECT 'challenge_participants_invalid' AS item, count(*) FROM public.challenge_participants cp
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = cp.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.challenges ch WHERE ch.id = cp.challenge_id);

SELECT 'posts_invalid_author' AS item, count(*) FROM public.posts p
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p.user_id);

SELECT 'challenges_invalid_creator' AS item, count(*) FROM public.challenges ch
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = ch.created_by);

SELECT 'communities_invalid_creator' AS item, count(*) FROM public.communities c
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = c.created_by);

-- ==========================
-- CLEAN: execução (execute dentro de transação)
-- 1) Para simular: BEGIN; --blocos abaixo--; ROLLBACK;
-- 2) Para aplicar:    BEGIN; --blocos abaixo--; COMMIT;
-- ==========================

BEGIN;

-- 1) Notificações inválidas (recipiente ou ator inexistente)
DELETE FROM public.notifications n
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = n.user_id)
   OR (n.actor_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM auth.users a WHERE a.id = n.actor_id));

-- 2) Mensagens inválidas (remetente ou destinatário inexistente)
DELETE FROM public.messages m
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = m.sender_id)
   OR NOT EXISTS (SELECT 1 FROM auth.users v WHERE v.id = m.receiver_id);

-- 3) Follows inválidos (usuarios inexistentes)
DELETE FROM public.follows f
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = f.follower_id)
   OR NOT EXISTS (SELECT 1 FROM auth.users v WHERE v.id = f.following_id);

-- 4) Remover posts cujos autores são inválidos (cascata vai limpar likes/comments/saved_posts)
DELETE FROM public.posts p
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p.user_id);

-- 5) Likes restantes com usuário ou post inválido
DELETE FROM public.likes l
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = l.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.posts p WHERE p.id = l.post_id);

-- 6) Comments restantes com usuário ou post inválido
DELETE FROM public.comments c
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = c.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.posts p WHERE p.id = c.post_id);

-- 7) Saved posts inválidos
DELETE FROM public.saved_posts sp
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = sp.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.posts p WHERE p.id = sp.post_id);

-- 8) Community members inválidos
DELETE FROM public.community_members cm
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = cm.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.communities c WHERE c.id = cm.community_id);

-- 9) Challenge participants inválidos
DELETE FROM public.challenge_participants cp
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = cp.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.challenges ch WHERE ch.id = cp.challenge_id);

-- 10) Nullify post references to communities/challenges that no longer exist
UPDATE public.posts p
SET community_id = NULL
WHERE p.community_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM public.communities c WHERE c.id = p.community_id);

UPDATE public.posts p
SET challenge_id = NULL
WHERE p.challenge_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM public.challenges ch WHERE ch.id = p.challenge_id);

-- 11) Remover desafios cujo criador é inválido
DELETE FROM public.challenges ch
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = ch.created_by);

-- 12) Remover comunidades cujo criador é inválido
DELETE FROM public.communities c
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = c.created_by);

COMMIT;

-- ==========================
-- Verificação pós-limpeza (execute após COMMIT)
-- ==========================
SELECT 'notifications_remaining' AS item, count(*) FROM public.notifications;
SELECT 'messages_remaining' AS item, count(*) FROM public.messages;
SELECT 'communities_remaining' AS item, count(*) FROM public.communities;
SELECT 'challenges_remaining' AS item, count(*) FROM public.challenges;
SELECT 'posts_remaining' AS item, count(*) FROM public.posts;
SELECT 'likes_remaining' AS item, count(*) FROM public.likes;
SELECT 'comments_remaining' AS item, count(*) FROM public.comments;
SELECT 'follows_remaining' AS item, count(*) FROM public.follows;
SELECT 'saved_posts_remaining' AS item, count(*) FROM public.saved_posts;
SELECT 'community_members_remaining' AS item, count(*) FROM public.community_members;
SELECT 'challenge_participants_remaining' AS item, count(*) FROM public.challenge_participants;

-- FIM
