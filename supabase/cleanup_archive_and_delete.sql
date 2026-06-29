-- TrendHub: Archive then delete orphaned/invalid-reference rows
-- Safe flow: PREVIEW -> ARCHIVE (INSERT ... SELECT) -> DELETE -> VERIFY
-- WARNING: faça backup antes de rodar.

-- ==========================
-- PREVIEW: show distinct offending ids and sample rows
-- Execute these SELECTs first to inspect bad data.
-- ==========================
-- Notifications referencing missing users
SELECT DISTINCT n.user_id AS orphan_user_id
FROM public.notifications n
LEFT JOIN auth.users u ON u.id = n.user_id
WHERE u.id IS NULL
LIMIT 50;

SELECT DISTINCT n.actor_id AS orphan_actor_id
FROM public.notifications n
LEFT JOIN auth.users a ON a.id = n.actor_id
WHERE n.actor_id IS NOT NULL AND a.id IS NULL
LIMIT 50;

-- Messages with missing sender/receiver
SELECT DISTINCT m.sender_id AS bad_sender
FROM public.messages m
LEFT JOIN auth.users u ON u.id = m.sender_id
WHERE u.id IS NULL
LIMIT 50;

SELECT DISTINCT m.receiver_id AS bad_receiver
FROM public.messages m
LEFT JOIN auth.users u ON u.id = m.receiver_id
WHERE u.id IS NULL
LIMIT 50;

-- Posts with missing authors
SELECT id, user_id FROM public.posts p
LEFT JOIN auth.users u ON u.id = p.user_id
WHERE u.id IS NULL
LIMIT 50;

-- Communities/challenges with missing creators
SELECT id, created_by FROM public.communities c
LEFT JOIN auth.users u ON u.id = c.created_by
WHERE u.id IS NULL
LIMIT 50;

SELECT id, created_by FROM public.challenges ch
LEFT JOIN auth.users u ON u.id = ch.created_by
WHERE u.id IS NULL
LIMIT 50;

-- Generic: show sample orphaned likes/comments/saved_posts/community_members/follows
SELECT id, user_id, post_id FROM public.likes l
LEFT JOIN auth.users u ON u.id = l.user_id
LEFT JOIN public.posts p ON p.id = l.post_id
WHERE u.id IS NULL OR p.id IS NULL
LIMIT 50;

SELECT id, user_id, post_id FROM public.comments c
LEFT JOIN auth.users u ON u.id = c.user_id
LEFT JOIN public.posts p ON p.id = c.post_id
WHERE u.id IS NULL OR p.id IS NULL
LIMIT 50;

-- ==========================
-- ARCHIVE + DELETE: wrap in transaction
-- This creates archive tables (if needed), copies offending rows there, then deletes originals.
-- Execute only after PREVIEW inspection.
-- ==========================
BEGIN;

-- Create archive tables if not exist (keeps same structure)
CREATE TABLE IF NOT EXISTS public.archive_notifications (LIKE public.notifications INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.archive_messages (LIKE public.messages INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.archive_posts (LIKE public.posts INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.archive_comments (LIKE public.comments INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.archive_likes (LIKE public.likes INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.archive_community_members (LIKE public.community_members INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.archive_follows (LIKE public.follows INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.archive_challenge_participants (LIKE public.challenge_participants INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.archive_saved_posts (LIKE public.saved_posts INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.archive_communities (LIKE public.communities INCLUDING ALL);
CREATE TABLE IF NOT EXISTS public.archive_challenges (LIKE public.challenges INCLUDING ALL);

-- Archive notifications
INSERT INTO public.archive_notifications
SELECT n.* FROM public.notifications n
LEFT JOIN auth.users u ON u.id = n.user_id
LEFT JOIN auth.users a ON a.id = n.actor_id
WHERE u.id IS NULL OR (n.actor_id IS NOT NULL AND a.id IS NULL);

-- Archive messages
INSERT INTO public.archive_messages
SELECT m.* FROM public.messages m
LEFT JOIN auth.users su ON su.id = m.sender_id
LEFT JOIN auth.users ru ON ru.id = m.receiver_id
WHERE su.id IS NULL OR ru.id IS NULL;

-- Archive posts with invalid authors
INSERT INTO public.archive_posts
SELECT p.* FROM public.posts p
LEFT JOIN auth.users u ON u.id = p.user_id
WHERE u.id IS NULL;

-- Archive comments with missing user or post
INSERT INTO public.archive_comments
SELECT c.* FROM public.comments c
LEFT JOIN auth.users u ON u.id = c.user_id
LEFT JOIN public.posts p ON p.id = c.post_id
WHERE u.id IS NULL OR p.id IS NULL;

-- Archive likes with missing user or post
INSERT INTO public.archive_likes
SELECT l.* FROM public.likes l
LEFT JOIN auth.users u ON u.id = l.user_id
LEFT JOIN public.posts p ON p.id = l.post_id
WHERE u.id IS NULL OR p.id IS NULL;

-- Archive community_members with missing user or community
INSERT INTO public.archive_community_members
SELECT cm.* FROM public.community_members cm
LEFT JOIN auth.users u ON u.id = cm.user_id
LEFT JOIN public.communities c ON c.id = cm.community_id
WHERE u.id IS NULL OR c.id IS NULL;

-- Archive follows with missing follower/following
INSERT INTO public.archive_follows
SELECT f.* FROM public.follows f
LEFT JOIN auth.users a ON a.id = f.follower_id
LEFT JOIN auth.users b ON b.id = f.following_id
WHERE a.id IS NULL OR b.id IS NULL;

-- Archive challenge_participants
INSERT INTO public.archive_challenge_participants
SELECT cp.* FROM public.challenge_participants cp
LEFT JOIN auth.users u ON u.id = cp.user_id
LEFT JOIN public.challenges ch ON ch.id = cp.challenge_id
WHERE u.id IS NULL OR ch.id IS NULL;

-- Archive saved_posts
INSERT INTO public.archive_saved_posts
SELECT sp.* FROM public.saved_posts sp
LEFT JOIN auth.users u ON u.id = sp.user_id
LEFT JOIN public.posts p ON p.id = sp.post_id
WHERE u.id IS NULL OR p.id IS NULL;

-- Archive communities with missing creators
INSERT INTO public.archive_communities
SELECT c.* FROM public.communities c
LEFT JOIN auth.users u ON u.id = c.created_by
WHERE u.id IS NULL;

-- Archive challenges with missing creators
INSERT INTO public.archive_challenges
SELECT ch.* FROM public.challenges ch
LEFT JOIN auth.users u ON u.id = ch.created_by
WHERE u.id IS NULL;

-- Now delete originals (same WHERE clauses)
DELETE FROM public.notifications n
USING auth.users u_left
WHERE (n.user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = n.user_id))
   OR (n.actor_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM auth.users a WHERE a.id = n.actor_id));

DELETE FROM public.messages m
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = m.sender_id)
   OR NOT EXISTS (SELECT 1 FROM auth.users v WHERE v.id = m.receiver_id);

DELETE FROM public.likes l
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = l.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.posts p WHERE p.id = l.post_id);

DELETE FROM public.comments c
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = c.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.posts p WHERE p.id = c.post_id);

DELETE FROM public.saved_posts sp
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = sp.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.posts p WHERE p.id = sp.post_id);

DELETE FROM public.community_members cm
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = cm.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.communities c WHERE c.id = cm.community_id);

DELETE FROM public.follows f
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = f.follower_id)
   OR NOT EXISTS (SELECT 1 FROM auth.users v WHERE v.id = f.following_id);

DELETE FROM public.challenge_participants cp
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = cp.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.challenges ch WHERE ch.id = cp.challenge_id);

-- Delete posts with invalid authors
DELETE FROM public.posts p
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p.user_id);

-- Nullify invalid post foreign keys
UPDATE public.posts p
SET community_id = NULL
WHERE p.community_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM public.communities c WHERE c.id = p.community_id);

UPDATE public.posts p
SET challenge_id = NULL
WHERE p.challenge_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM public.challenges ch WHERE ch.id = p.challenge_id);

-- Delete communities and challenges with invalid creators (archive done above)
DELETE FROM public.challenges ch
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = ch.created_by);

DELETE FROM public.communities c
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = c.created_by);

COMMIT;

-- ==========================
-- Post-checks: counts in archives and remaining
-- ==========================
SELECT 'archived_notifications' AS what, count(*) FROM public.archive_notifications;
SELECT 'archived_messages' AS what, count(*) FROM public.archive_messages;
SELECT 'archived_posts' AS what, count(*) FROM public.archive_posts;
SELECT 'archived_comments' AS what, count(*) FROM public.archive_comments;
SELECT 'archived_likes' AS what, count(*) FROM public.archive_likes;
SELECT 'archived_communities' AS what, count(*) FROM public.archive_communities;
SELECT 'archived_challenges' AS what, count(*) FROM public.archive_challenges;

SELECT 'notifications_remaining' AS what, count(*) FROM public.notifications;
SELECT 'messages_remaining' AS what, count(*) FROM public.messages;
SELECT 'posts_remaining' AS what, count(*) FROM public.posts;
SELECT 'comments_remaining' AS what, count(*) FROM public.comments;
SELECT 'likes_remaining' AS what, count(*) FROM public.likes;
SELECT 'communities_remaining' AS what, count(*) FROM public.communities;
SELECT 'challenges_remaining' AS what, count(*) FROM public.challenges;

-- End
