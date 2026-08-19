-- Feed social upgrade: comment likes, sounds catalog, post sound bindings, saved_posts docs

-- ---------------------------------------------------------------------------
-- saved_posts (remote already exists; document locally + ensure RLS)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.saved_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, post_id)
);

ALTER TABLE public.saved_posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS saved_posts_own ON public.saved_posts;
CREATE POLICY saved_posts_own ON public.saved_posts
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS saved_posts_user_idx ON public.saved_posts (user_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- Comment likes
-- ---------------------------------------------------------------------------
ALTER TABLE public.post_comments
  ADD COLUMN IF NOT EXISTS like_count integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.post_comment_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id uuid NOT NULL REFERENCES public.post_comments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (comment_id, user_id)
);

ALTER TABLE public.post_comment_likes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS post_comment_likes_own ON public.post_comment_likes;
CREATE POLICY post_comment_likes_own ON public.post_comment_likes
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS post_comment_likes_read ON public.post_comment_likes;
CREATE POLICY post_comment_likes_read ON public.post_comment_likes FOR SELECT USING (true);

CREATE OR REPLACE FUNCTION public.update_comment_like_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.post_comments SET like_count = like_count + 1 WHERE id = NEW.comment_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.post_comments SET like_count = GREATEST(like_count - 1, 0) WHERE id = OLD.comment_id;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS post_comment_likes_count ON public.post_comment_likes;
CREATE TRIGGER post_comment_likes_count
  AFTER INSERT OR DELETE ON public.post_comment_likes
  FOR EACH ROW EXECUTE FUNCTION public.update_comment_like_count();

-- ---------------------------------------------------------------------------
-- Sounds catalog
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sounds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  media_asset_id uuid NOT NULL REFERENCES public.media_assets(id) ON DELETE CASCADE,
  owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  source_type text NOT NULL DEFAULT 'library' CHECK (source_type IN ('library', 'user_import', 'original')),
  title text NOT NULL,
  artist text,
  description text,
  duration_ms integer,
  attribution text,
  license_type text DEFAULT 'user_owned',
  moderation_status text NOT NULL DEFAULT 'pending' CHECK (moderation_status IN ('pending', 'approved', 'rejected')),
  use_count integer NOT NULL DEFAULT 0,
  search_vector tsvector GENERATED ALWAYS AS (
    to_tsvector('english', coalesce(title, '') || ' ' || coalesce(artist, '') || ' ' || coalesce(description, ''))
  ) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sounds_search_idx ON public.sounds USING gin (search_vector);
CREATE INDEX IF NOT EXISTS sounds_approved_idx ON public.sounds (moderation_status, use_count DESC);

ALTER TABLE public.sounds ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sounds_read ON public.sounds;
CREATE POLICY sounds_read ON public.sounds FOR SELECT USING (
  moderation_status = 'approved' OR owner_id = auth.uid()
);

DROP POLICY IF EXISTS sounds_insert ON public.sounds;
CREATE POLICY sounds_insert ON public.sounds FOR INSERT WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS sounds_update ON public.sounds;
CREATE POLICY sounds_update ON public.sounds FOR UPDATE USING (owner_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Post ↔ sound binding + processing metadata on posts
-- ---------------------------------------------------------------------------
ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS processing_status text DEFAULT 'ready'
    CHECK (processing_status IN ('pending', 'processing', 'ready', 'failed')),
  ADD COLUMN IF NOT EXISTS processing_error text;

CREATE TABLE IF NOT EXISTS public.post_sounds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  sound_id uuid NOT NULL REFERENCES public.sounds(id) ON DELETE RESTRICT,
  trim_start_ms integer NOT NULL DEFAULT 0,
  trim_end_ms integer,
  video_offset_ms integer NOT NULL DEFAULT 0,
  sound_volume numeric(3,2) NOT NULL DEFAULT 1.0 CHECK (sound_volume >= 0 AND sound_volume <= 1),
  original_volume numeric(3,2) NOT NULL DEFAULT 0.0 CHECK (original_volume >= 0 AND original_volume <= 1),
  attribution_snapshot jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id)
);

ALTER TABLE public.post_sounds ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS post_sounds_read ON public.post_sounds;
CREATE POLICY post_sounds_read ON public.post_sounds FOR SELECT USING (true);

DROP POLICY IF EXISTS post_sounds_insert ON public.post_sounds;
CREATE POLICY post_sounds_insert ON public.post_sounds FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_id AND p.user_id = auth.uid())
);

DROP POLICY IF EXISTS post_sounds_update ON public.post_sounds;
CREATE POLICY post_sounds_update ON public.post_sounds FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_id AND p.user_id = auth.uid())
);

-- User sound favorites
CREATE TABLE IF NOT EXISTS public.sound_favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sound_id uuid NOT NULL REFERENCES public.sounds(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, sound_id)
);

ALTER TABLE public.sound_favorites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sound_favorites_own ON public.sound_favorites;
CREATE POLICY sound_favorites_own ON public.sound_favorites
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
