-- Durable lifecycle cleanup for user media and 24-hour Status.
-- External objects are deleted by the media-cleanup Edge Function before
-- their owning database rows are removed.

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

ALTER TABLE public.media_assets
  DROP CONSTRAINT IF EXISTS media_assets_purpose_check;
ALTER TABLE public.media_assets
  ADD CONSTRAINT media_assets_purpose_check
  CHECK (
    purpose IN (
      'profile', 'banner', 'post', 'chat', 'status', 'community',
      'academic', 'private', 'document', 'other', 'sound'
    )
  );

ALTER TABLE public.status_items
  ADD COLUMN IF NOT EXISTS media_asset_id uuid
  REFERENCES public.media_assets(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_status_items_media_asset
  ON public.status_items(media_asset_id)
  WHERE media_asset_id IS NOT NULL;

INSERT INTO storage.buckets (id, name, public)
VALUES ('status-media', 'status-media', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS status_media_select ON storage.objects;
CREATE POLICY status_media_select ON storage.objects
  FOR SELECT USING (bucket_id = 'status-media');

-- RLS deliberately has no client policies. Only postgres/service_role may
-- read this value; it authenticates the scheduled cleanup request.
CREATE TABLE IF NOT EXISTS public.system_secrets (
  name text PRIMARY KEY,
  secret text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  rotated_at timestamptz
);
ALTER TABLE public.system_secrets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.system_secrets FROM anon, authenticated;

INSERT INTO public.system_secrets (name, secret)
VALUES (
  'media_cleanup_cron',
  encode(gen_random_bytes(32), 'hex')
)
ON CONFLICT (name) DO NOTHING;

-- Never count the creator viewing their own post. Remove historical
-- self-views, then rebuild aggregates before replacing the RPC.
DELETE FROM public.post_views pv
USING public.posts p
WHERE pv.post_id = p.id
  AND pv.viewer_id = p.user_id;

UPDATE public.posts p
SET view_count = (
  SELECT count(*)::integer
  FROM public.post_views pv
  WHERE pv.post_id = p.id
    AND pv.qualified = true
    AND pv.viewer_id IS DISTINCT FROM p.user_id
);

CREATE OR REPLACE FUNCTION public.record_qualified_post_view(
  p_post_id uuid,
  p_session_id text,
  p_watch_ms integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  viewer uuid := auth.uid();
  owner_id uuid;
  threshold_ms integer := 3000;
  is_qualified boolean := p_watch_ms >= threshold_ms;
  stored_qualified boolean := false;
BEGIN
  IF viewer IS NULL THEN
    RETURN jsonb_build_object(
      'qualified', false,
      'view_count', COALESCE((SELECT view_count FROM posts WHERE id = p_post_id), 0),
      'reason', 'authentication_required'
    );
  END IF;

  SELECT user_id INTO owner_id FROM posts WHERE id = p_post_id;
  IF owner_id IS NULL THEN
    RAISE EXCEPTION 'Post not found';
  END IF;

  IF owner_id = viewer THEN
    RETURN jsonb_build_object(
      'qualified', false,
      'view_count', COALESCE((SELECT view_count FROM posts WHERE id = p_post_id), 0),
      'reason', 'owner_view'
    );
  END IF;

  IF p_session_id IS NULL OR length(trim(p_session_id)) = 0 THEN
    RAISE EXCEPTION 'session_id required';
  END IF;

  INSERT INTO post_views (post_id, viewer_id, session_id, watch_ms, qualified)
  VALUES (p_post_id, viewer, p_session_id, GREATEST(p_watch_ms, 0), is_qualified)
  ON CONFLICT (post_id, viewer_id, session_id)
  DO UPDATE SET
    watch_ms = GREATEST(post_views.watch_ms, EXCLUDED.watch_ms),
    qualified = post_views.qualified OR EXCLUDED.qualified;

  SELECT pv.qualified INTO stored_qualified
  FROM post_views pv
  WHERE pv.post_id = p_post_id
    AND pv.viewer_id = viewer
    AND pv.session_id = p_session_id;

  IF stored_qualified THEN
    UPDATE posts
    SET view_count = (
      SELECT count(*)::integer
      FROM post_views
      WHERE post_id = p_post_id
        AND qualified = true
        AND viewer_id IS DISTINCT FROM owner_id
    )
    WHERE id = p_post_id;
  END IF;

  RETURN jsonb_build_object(
    'qualified', stored_qualified,
    'view_count', (SELECT view_count FROM posts WHERE id = p_post_id)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_qualified_post_view(uuid, text, integer)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_qualified_post_view(uuid, text, integer)
  TO authenticated;

-- Run every ten minutes. The function itself only removes updates whose
-- expires_at is at or before the current database time.
SELECT cron.schedule(
  'studly-expired-status-media-cleanup',
  '*/10 * * * *',
  $job$
    SELECT net.http_post(
      url := 'https://lpreoomcsvwxdiozqcjk.supabase.co/functions/v1/media-cleanup',
      headers := jsonb_build_object('Content-Type', 'application/json'),
      body := jsonb_build_object(
        'mode', 'expired_statuses',
        'cron_secret', (
          SELECT secret
          FROM public.system_secrets
          WHERE name = 'media_cleanup_cron'
        )
      ),
      timeout_milliseconds := 30000
    );
  $job$
);
