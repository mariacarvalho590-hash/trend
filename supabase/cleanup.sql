-- Supabase cleanup helpers for TrendHub
-- WARNING: Always backup your database before running these scripts.
-- Save this file locally and run in Supabase SQL Editor or via psql.

-- ==========================
-- 0) Quick safety checks
-- ==========================
-- Verify counts before deleting (example):
-- SELECT count(*) FROM public.notifications;

-- ==========================
-- 1) FULL WIPE (remove ALL rows, keep schema)
-- Usage: run this when you want an empty DB for all listed tables.
-- This truncates the listed tables and restarts identity counters.
-- ==========================
BEGIN;
TRUNCATE TABLE
  public.saved_posts,
  public.challenge_participants,
  public.notifications,
  public.messages,
  public.comments,
  public.likes,
  public.follows,
  public.community_members,
  public.posts,
  public.challenges,
  public.communities,
  public.users
RESTART IDENTITY CASCADE;
COMMIT;

-- ==========================
-- 2) RESET ALL SEQUENCES in schema public (if any exist)
-- Usage: run to set serial/bigserial sequences back to 1.
-- Note: TrendHub uses UUID PKs, so sequences may not exist; this is safe.
-- ==========================
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT sequence_schema, sequence_name
    FROM information_schema.sequences
    WHERE sequence_schema = 'public'
  LOOP
    EXECUTE format('ALTER SEQUENCE %I.%I RESTART WITH 1', r.sequence_schema, r.sequence_name);
  END LOOP;
END $$;

-- ==========================
-- 3) SELECTIVE CLEANUP (remove orphaned/test data)
-- Usage: run these DELETEs to remove rows that reference missing users
-- or missing parent entities. Run SELECT ... WHERE ... first to preview.
-- ==========================

-- 3.1 Notifications where the recipient or actor does not exist
DELETE FROM public.notifications n
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = n.user_id)
   OR (n.actor_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM auth.users a WHERE a.id = n.actor_id));

-- 3.2 Messages where sender or receiver does not exist
DELETE FROM public.messages m
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = m.sender_id)
   OR NOT EXISTS (SELECT 1 FROM auth.users v WHERE v.id = m.receiver_id);

-- 3.3 Posts whose author does not exist
DELETE FROM public.posts p
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p.user_id);

-- 3.4 Comments with missing user or missing post
DELETE FROM public.comments c
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = c.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.posts p WHERE p.id = c.post_id);

-- 3.5 Likes with missing user or post
DELETE FROM public.likes l
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = l.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.posts p WHERE p.id = l.post_id);

-- 3.6 Community members with missing user or community
DELETE FROM public.community_members cm
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = cm.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.communities c WHERE c.id = cm.community_id);

-- 3.7 Follows where follower or following is missing
DELETE FROM public.follows f
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = f.follower_id)
   OR NOT EXISTS (SELECT 1 FROM auth.users v WHERE v.id = f.following_id);

-- 3.8 Challenge participants with missing user or challenge
DELETE FROM public.challenge_participants cp
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = cp.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.challenges ch WHERE ch.id = cp.challenge_id);

-- 3.9 Saved posts with missing user or post
DELETE FROM public.saved_posts sp
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = sp.user_id)
   OR NOT EXISTS (SELECT 1 FROM public.posts p WHERE p.id = sp.post_id);

-- 3.10 Communities created by non-existent users (optional)
-- WARNING: deleting communities will cascade to dependent tables with ON DELETE CASCADE
DELETE FROM public.communities c
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = c.created_by);

-- 3.11 Option: nullify invalid foreign keys instead of deleting
-- Example: set community_id to NULL on posts that point to a removed community
UPDATE public.posts p
SET community_id = NULL
WHERE p.community_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM public.communities c WHERE c.id = p.community_id);

-- ==========================
-- 4) KEEP ONLY ESSENTIAL COMMUNITIES (example)
-- Usage: set the list of community names (or ids) you WANT to keep, others will be removed.
-- Replace names in the INSERT below with your real essential community names.
-- ==========================
BEGIN;
CREATE TEMP TABLE tmp_keep_communities(name text);
INSERT INTO tmp_keep_communities VALUES ('Essencial 1'), ('Essencial 2');

DELETE FROM public.communities
WHERE name NOT IN (SELECT name FROM tmp_keep_communities);

DROP TABLE tmp_keep_communities;
COMMIT;

-- ==========================
-- End of cleanup helpers
-- ==========================
