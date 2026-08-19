-- Phase 14: private vault schema — safer metadata, KDF params, file limits.

ALTER TABLE public.security_settings
  ADD COLUMN IF NOT EXISTS kdf_params jsonb NOT NULL DEFAULT jsonb_build_object(
    'alg', 'scrypt',
    'version', 1,
    'N', 4096,
    'r', 8,
    'p', 1,
    'dkLen', 32
  );

ALTER TABLE public.security_settings
  DROP CONSTRAINT IF EXISTS security_settings_kdf_params_object;
ALTER TABLE public.security_settings
  ADD CONSTRAINT security_settings_kdf_params_object
  CHECK (jsonb_typeof(kdf_params) = 'object');

ALTER TABLE public.private_collections
  ADD COLUMN IF NOT EXISTS encrypted_name text;
ALTER TABLE public.private_collections
  ADD COLUMN IF NOT EXISTS kdf_params jsonb NOT NULL DEFAULT jsonb_build_object(
    'alg', 'scrypt',
    'version', 1,
    'N', 4096,
    'r', 8,
    'p', 1,
    'dkLen', 32
  );

ALTER TABLE public.private_collections
  DROP CONSTRAINT IF EXISTS private_collections_kdf_params_object;
ALTER TABLE public.private_collections
  ADD CONSTRAINT private_collections_kdf_params_object
  CHECK (jsonb_typeof(kdf_params) = 'object');

ALTER TABLE public.private_items
  ADD COLUMN IF NOT EXISTS encrypted_title text;
ALTER TABLE public.private_items
  ADD COLUMN IF NOT EXISTS byte_size bigint;
ALTER TABLE public.private_items
  ADD COLUMN IF NOT EXISTS chunk_count integer;

ALTER TABLE public.private_items
  DROP CONSTRAINT IF EXISTS private_items_byte_size_nonneg;
ALTER TABLE public.private_items
  ADD CONSTRAINT private_items_byte_size_nonneg
  CHECK (byte_size IS NULL OR byte_size >= 0);

ALTER TABLE public.private_items
  DROP CONSTRAINT IF EXISTS private_items_byte_size_max;
ALTER TABLE public.private_items
  ADD CONSTRAINT private_items_byte_size_max
  CHECK (byte_size IS NULL OR byte_size <= 52428800);

ALTER TABLE public.private_items
  DROP CONSTRAINT IF EXISTS private_items_chunk_count_nonneg;
ALTER TABLE public.private_items
  ADD CONSTRAINT private_items_chunk_count_nonneg
  CHECK (chunk_count IS NULL OR chunk_count >= 0);

CREATE OR REPLACE FUNCTION private.enforce_private_item_hardening()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
BEGIN
  IF NEW.encrypted_title IS NOT NULL THEN
    NEW.title := '';
  END IF;

  IF TG_OP = 'INSERT'
    AND NEW.type IN ('document', 'media')
    AND NEW.storage_path IS NOT NULL
    AND NEW.media_asset_id IS NULL THEN
    RAISE EXCEPTION 'Private files must reference a media asset';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS private_items_hardening_trg ON public.private_items;
CREATE TRIGGER private_items_hardening_trg
BEFORE INSERT OR UPDATE ON public.private_items
FOR EACH ROW EXECUTE FUNCTION private.enforce_private_item_hardening();

CREATE OR REPLACE FUNCTION private.sanitize_private_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
BEGIN
  IF NEW.type ILIKE 'private%'
    OR COALESCE(NEW.data->>'private', '') IN ('true', '1')
    OR COALESCE(NEW.data->>'sensitive', '') IN ('true', '1')
    OR COALESCE(NEW.data->>'type', '') ILIKE 'private%' THEN
    NEW.title := 'Private area';
    NEW.body := 'Open the app to continue';
    NEW.data := jsonb_build_object(
      'type', CASE
        WHEN NEW.type ILIKE 'private%' THEN NEW.type
        WHEN COALESCE(NEW.data->>'type', '') ILIKE 'private%' THEN NEW.data->>'type'
        ELSE 'private'
      END,
      'private', true,
      'sensitive', true
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS notifications_private_sanitize_trg ON public.notifications;
CREATE TRIGGER notifications_private_sanitize_trg
BEFORE INSERT ON public.notifications
FOR EACH ROW EXECUTE FUNCTION private.sanitize_private_notification();
