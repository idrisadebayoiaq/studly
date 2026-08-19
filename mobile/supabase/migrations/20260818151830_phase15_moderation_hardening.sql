-- Phase 15: server-controlled upload validation, quarantine, and moderation audit.

ALTER TABLE public.media_assets
  DROP CONSTRAINT IF EXISTS media_assets_moderation_status_check;

ALTER TABLE public.media_assets
  ADD CONSTRAINT media_assets_moderation_status_check
  CHECK (moderation_status IN ('pending', 'approved', 'rejected', 'flagged', 'quarantined'));

CREATE TABLE IF NOT EXISTS public.media_moderation_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  media_asset_id uuid NOT NULL REFERENCES public.media_assets(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  event_type text NOT NULL
    CHECK (event_type IN ('submitted', 'approved', 'rejected', 'flagged', 'quarantined', 'released')),
  reason text CHECK (reason IS NULL OR char_length(reason) <= 2000),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX media_moderation_events_asset_idx
  ON public.media_moderation_events (media_asset_id, created_at DESC);

CREATE OR REPLACE FUNCTION private.validate_media_asset(
  p_media_asset_id uuid,
  p_purpose text,
  p_mime_type text,
  p_file_size bigint
)
RETURNS public.media_assets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_asset public.media_assets;
  v_status text := 'pending';
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT *
  INTO v_asset
  FROM public.media_assets
  WHERE id = p_media_asset_id
    AND user_id = auth.uid();

  IF v_asset.id IS NULL THEN
    RAISE EXCEPTION 'Media asset not found';
  END IF;

  IF p_file_size IS NULL OR p_file_size <= 0 THEN
    RAISE EXCEPTION 'Invalid file size';
  END IF;

  IF p_purpose IN ('chat', 'community', 'academic', 'document', 'post', 'status') THEN
    IF p_mime_type IS NULL OR char_length(trim(p_mime_type)) = 0 THEN
      v_status := 'quarantined';
    ELSIF p_mime_type IN (
      'application/x-msdownload',
      'application/x-dosexec',
      'application/vnd.microsoft.portable-executable',
      'application/x-sh',
      'application/x-bat'
    ) THEN
      v_status := 'quarantined';
    END IF;
  END IF;

  UPDATE public.media_assets
  SET
    purpose = p_purpose,
    mime_type = p_mime_type,
    file_size = p_file_size,
    moderation_status = v_status,
    status = CASE WHEN v_status = 'quarantined' THEN 'flagged' ELSE 'uploaded' END,
    updated_at = now()
  WHERE id = p_media_asset_id
  RETURNING * INTO v_asset;

  INSERT INTO public.media_moderation_events (
    media_asset_id,
    actor_id,
    event_type,
    reason,
    metadata
  )
  VALUES (
    v_asset.id,
    auth.uid(),
    CASE WHEN v_status = 'quarantined' THEN 'quarantined' ELSE 'submitted' END,
    CASE WHEN v_status = 'quarantined' THEN 'Upload blocked by server validation' ELSE NULL END,
    jsonb_build_object('purpose', p_purpose, 'mime_type', p_mime_type, 'file_size', p_file_size)
  );

  RETURN v_asset;
END;
$$;

CREATE OR REPLACE FUNCTION private.can_deliver_media_asset(
  p_media_asset_id uuid,
  p_user_id uuid DEFAULT auth.uid()
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
  SELECT p_user_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.media_assets ma
    WHERE ma.id = p_media_asset_id
      AND ma.status <> 'deleted'
      AND ma.moderation_status IN ('approved', 'pending')
      AND (
        ma.user_id = p_user_id
        OR public.is_studly_super_admin()
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.validate_media_asset(
  p_media_asset_id uuid,
  p_purpose text,
  p_mime_type text,
  p_file_size bigint
)
RETURNS public.media_assets
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.validate_media_asset(
    p_media_asset_id,
    p_purpose,
    p_mime_type,
    p_file_size
  );
$$;

ALTER TABLE public.media_moderation_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.media_moderation_events FROM anon, authenticated;
GRANT SELECT ON TABLE public.media_moderation_events TO authenticated;

CREATE POLICY media_moderation_events_owner_select
ON public.media_moderation_events FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.media_assets ma
    WHERE ma.id = media_moderation_events.media_asset_id
      AND ma.user_id = (SELECT auth.uid())
  )
  OR public.is_studly_super_admin()
);

REVOKE ALL ON FUNCTION private.validate_media_asset(uuid, text, text, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_deliver_media_asset(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.validate_media_asset(uuid, text, text, bigint) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.validate_media_asset(uuid, text, text, bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.validate_media_asset(uuid, text, text, bigint) TO authenticated;
