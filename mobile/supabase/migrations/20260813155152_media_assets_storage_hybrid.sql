-- Reconciled from live Supabase migration ledger on 2026-08-16.
-- Version: 20260813155152  Name: media_assets_storage_hybrid

-- Central media registry + quotas for hybrid Cloudinary/Supabase storage

CREATE TABLE IF NOT EXISTS public.media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('supabase', 'cloudinary')),
  media_type text NOT NULL CHECK (media_type IN ('image', 'video', 'document', 'audio', 'other')),
  purpose text NOT NULL CHECK (purpose IN ('profile', 'banner', 'post', 'chat', 'community', 'academic', 'private', 'document', 'other')),
  storage_path text,
  bucket text,
  cloudinary_public_id text,
  secure_url text,
  thumbnail_url text,
  mime_type text,
  format text,
  file_size bigint DEFAULT 0,
  width integer,
  height integer,
  duration numeric,
  original_filename text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'uploaded', 'attached', 'approved', 'rejected', 'flagged', 'orphan', 'deleted')),
  moderation_status text NOT NULL DEFAULT 'pending' CHECK (moderation_status IN ('pending', 'approved', 'rejected', 'flagged')),
  conversation_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS media_assets_user_id_idx ON public.media_assets (user_id);
CREATE INDEX IF NOT EXISTS media_assets_status_idx ON public.media_assets (status);
CREATE INDEX IF NOT EXISTS media_assets_public_id_idx ON public.media_assets (cloudinary_public_id) WHERE cloudinary_public_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.storage_usage (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  total_bytes bigint NOT NULL DEFAULT 0,
  plan_code text NOT NULL DEFAULT 'free',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.post_media
  ADD COLUMN IF NOT EXISTS media_asset_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL;

ALTER TABLE public.message_media
  ADD COLUMN IF NOT EXISTS media_asset_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_media_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS banner_media_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL;

ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_usage ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS media_assets_select_own ON public.media_assets;
CREATE POLICY media_assets_select_own ON public.media_assets
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_studly_admin());

DROP POLICY IF EXISTS media_assets_insert_own ON public.media_assets;
CREATE POLICY media_assets_insert_own ON public.media_assets
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS media_assets_update_own ON public.media_assets;
CREATE POLICY media_assets_update_own ON public.media_assets
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_studly_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_studly_admin());

DROP POLICY IF EXISTS media_assets_delete_own ON public.media_assets;
CREATE POLICY media_assets_delete_own ON public.media_assets
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.is_studly_admin());

DROP POLICY IF EXISTS storage_usage_select_own ON public.storage_usage;
CREATE POLICY storage_usage_select_own ON public.storage_usage
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_studly_admin());

DROP POLICY IF EXISTS storage_usage_upsert_own ON public.storage_usage;
CREATE POLICY storage_usage_upsert_own ON public.storage_usage
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.storage_quota_bytes(p_plan text)
RETURNS bigint
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE lower(coalesce(p_plan, 'free'))
    WHEN 'premium' THEN 10737418240::bigint
    WHEN 'pro' THEN 53687091200::bigint
    ELSE 524288000::bigint
  END;
$$;

CREATE OR REPLACE FUNCTION public.assert_storage_quota(p_additional bigint)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  usage_row public.storage_usage%ROWTYPE;
  quota bigint;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF coalesce(p_additional, 0) < 0 THEN RAISE EXCEPTION 'Invalid size'; END IF;

  INSERT INTO public.storage_usage (user_id) VALUES (uid)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO usage_row FROM public.storage_usage WHERE user_id = uid FOR UPDATE;
  quota := public.storage_quota_bytes(usage_row.plan_code);

  IF usage_row.total_bytes + coalesce(p_additional, 0) > quota THEN
    RAISE EXCEPTION 'Storage quota exceeded';
  END IF;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.bump_storage_usage()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.storage_usage (user_id, total_bytes, updated_at)
    VALUES (NEW.user_id, coalesce(NEW.file_size, 0), now())
    ON CONFLICT (user_id) DO UPDATE
      SET total_bytes = public.storage_usage.total_bytes + coalesce(NEW.file_size, 0),
          updated_at = now();
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.status = 'deleted' AND OLD.status <> 'deleted' THEN
      UPDATE public.storage_usage
      SET total_bytes = GREATEST(0, total_bytes - coalesce(OLD.file_size, 0)),
          updated_at = now()
      WHERE user_id = OLD.user_id;
    ELSIF coalesce(NEW.file_size, 0) <> coalesce(OLD.file_size, 0) AND NEW.status <> 'deleted' THEN
      UPDATE public.storage_usage
      SET total_bytes = GREATEST(0, total_bytes - coalesce(OLD.file_size, 0) + coalesce(NEW.file_size, 0)),
          updated_at = now()
      WHERE user_id = NEW.user_id;
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'deleted' THEN
      UPDATE public.storage_usage
      SET total_bytes = GREATEST(0, total_bytes - coalesce(OLD.file_size, 0)),
          updated_at = now()
      WHERE user_id = OLD.user_id;
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS media_assets_usage_trg ON public.media_assets;
CREATE TRIGGER media_assets_usage_trg
AFTER INSERT OR UPDATE OR DELETE ON public.media_assets
FOR EACH ROW EXECUTE FUNCTION public.bump_storage_usage();

GRANT EXECUTE ON FUNCTION public.assert_storage_quota(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.storage_quota_bytes(text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.assert_storage_quota(bigint) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.bump_storage_usage() FROM PUBLIC, anon, authenticated;
