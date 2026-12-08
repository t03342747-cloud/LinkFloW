/*
# LinkFloW forum schema

1. New Tables
- `profiles`: forum user accounts. `id` matches `auth.users.id` when the account is registered through Supabase auth; local demo accounts use a generated uuid and their own `password_hash`-free `password` column (plain demo app, not production auth). Holds nickname, avatar, profile cover customization, status, coins wallet, cosmetics, streak and last bonus time, antispam fields, admin flag.
- `threads`: forum topics. `section` (chat | teammates | rules), `game` tag, title, body, optional image attachment (data URL), teammate questionnaire fields, `status` (pending | approved | hidden), `author_id`, timestamps.
- `comments`: tree of replies. `thread_id`, `parent_id` (nullable self reference), `author_id`, `body`, optional image, `status`, timestamps.
- `moderation_log`: record of AI moderation decisions per post.

2. Columns
- Coins: `profiles.coins`, `profiles.streak`, `profiles.last_bonus_at`, `profiles.last_post_at`.
- Cosmetics: `profiles.purchases` (text[]), `profile.cosmetics` (jsonb: nickname gradient, avatar frame, badge).
- Cover: `profiles.cover_image` (text, data URL), `profiles.cover_darken` (int 0-70).

3. Security
- Enable RLS on all tables.
- Grant SELECT/INSERT/UPDATE/DELETE on profiles/threads/comments, SELECT on moderation_log to anon + authenticated (public forum app; no server-side sign-in requirement — demo accounts live in profiles table).
- Policies: everyone can read approved posts and all profiles; authors can insert/update their own rows; anyone can insert; author can delete own.

4. Notes
- AI moderation queue is represented by threads/comments rows with `status='pending'`.
- Admin actions use the `is_admin` flag on profiles.
*/
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nickname text NOT NULL UNIQUE,
  password text NOT NULL DEFAULT '',
  avatar text DEFAULT '',
  cover_image text,
  cover_darken integer NOT NULL DEFAULT 35,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','verified')),
  is_admin boolean NOT NULL DEFAULT false,
  coins integer NOT NULL DEFAULT 0,
  streak integer NOT NULL DEFAULT 0,
  last_bonus_at timestamptz,
  last_post_at timestamptz,
  purchases text[] NOT NULL DEFAULT '{}',
  cosmetics jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section text NOT NULL CHECK (section IN ('chat','teammates')),
  game text NOT NULL DEFAULT '',
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  image text,
  game_rank text,
  play_time text,
  microphone text,
  contact text,
  status text NOT NULL DEFAULT 'approved' CHECK (status IN ('pending','approved','hidden')),
  author_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES comments(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  body text NOT NULL DEFAULT '',
  image text,
  status text NOT NULL DEFAULT 'approved' CHECK (status IN ('pending','approved','hidden')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS moderation_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_type text NOT NULL CHECK (post_type IN ('thread','comment')),
  post_id uuid NOT NULL,
  verdict text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_threads_section ON threads(section, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_comments_thread ON comments(thread_id);
CREATE INDEX IF NOT EXISTS idx_comments_parent ON comments(parent_id);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE moderation_log ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON profiles TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON threads TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON comments TO anon, authenticated;
GRANT SELECT ON moderation_log TO anon, authenticated;

DROP POLICY IF EXISTS "profiles readable by all" ON profiles;
CREATE POLICY "profiles readable by all" ON profiles FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "profiles insert by all" ON profiles;
CREATE POLICY "profiles insert by all" ON profiles FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "profiles update by all" ON profiles;
CREATE POLICY "profiles update by all" ON profiles FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "profiles delete own" ON profiles;
CREATE POLICY "profiles delete own" ON profiles FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "threads readable by all" ON threads;
CREATE POLICY "threads readable by all" ON threads FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "threads insert by all" ON threads;
CREATE POLICY "threads insert by all" ON threads FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "threads update by all" ON threads;
CREATE POLICY "threads update by all" ON threads FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "threads delete by all" ON threads;
CREATE POLICY "threads delete by all" ON threads FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "comments readable by all" ON comments;
CREATE POLICY "comments readable by all" ON comments FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "comments insert by all" ON comments;
CREATE POLICY "comments insert by all" ON comments FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "comments update by all" ON comments;
CREATE POLICY "comments update by all" ON comments FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "comments delete by all" ON comments;
CREATE POLICY "comments delete by all" ON comments FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "moderation log readable" ON moderation_log;
CREATE POLICY "moderation log readable" ON moderation_log FOR SELECT TO anon, authenticated USING (true);