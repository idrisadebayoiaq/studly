-- Phase 15: block shared delivery of rejected/quarantined media, harden
-- upload validation, and complete reporting / human review.

CREATE INDEX IF NOT EXISTS media_assets_bucket_path_idx
  ON public.media_assets (bucket, storage_path)
  WHERE storage_path IS NOT NULL;

CREATE INDEX IF NOT EXISTS media_assets_moderation_idx
  ON public.media_assets (moderation_status, created_at DESC)
  WHERE moderation_status IN ('pending', 'flagged', 'quarantined', 'rejected');

ALTER TABLE public.reports
  ADD COLUMN IF NOT EXISTS reported_media_asset_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL;

ALTER TABLE public.moderation_queue
  DROP CONSTRAINT IF EXISTS moderation_queue_content_type_check;

ALTER TABLE public.moderation_queue
  ADD CONSTRAINT moderation_queue_content_type_check
  CHECK (content_type IN (
    'post', 'message', 'comment', 'profile', 'discussion', 'media', 'community'
  ));

CREATE OR REPLACE FUNCTION private.media_moderation_allowed()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  SELECT current_setting('studly.allow_media_moderation', true) = '1';
$$;

CREATE OR REPLACE FUNCTION private.dangerous_upload_extension(p_name text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog
AS $$
  SELECT COALESCE(
    lower(substring(p_name FROM '\.([A-Za-z0-9]+)$')) IN (
      'exe','bat','cmd','com','scr','pif','msi','dll','sys','apk','dmg','iso',
      'js','jse','vbs','vbe','ws','wsf','wsh','ps1','sh','bash','cgi',
      'html','htm','hta','svg','php','phtml','jar','class','war','ear',
      'docm','xlsm','pptm','xlsb','xlam',
      'zip','rar','7z','tar','gz','tgz','bz2','xz'
    ),
    false
  );
$$;

CREATE OR REPLACE FUNCTION private.dangerous_upload_mime(p_mime text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog
AS $$
  SELECT COALESCE(lower(trim(p_mime)), '') IN (
    'application/x-msdownload',
    'application/x-dosexec',
    'application/vnd.microsoft.portable-executable',
    'application/x-msdos-program',
    'application/x-executable',
    'application/x-sh',
    'application/x-bat',
    'application/x-csh',
    'application/javascript',
    'text/javascript',
    'text/html',
    'application/xhtml+xml',
    'image/svg+xml',
    'application/x-httpd-php',
    'application/java-archive',
    'application/x-iso9660-image',
    'application/zip',
    'application/x-rar-compressed',
    'application/x-7z-compressed',
    'application/gzip',
    'application/x-tar'
  );
$$;

CREATE OR REPLACE FUNCTION private.upload_size_limit(p_purpose text, p_mime text)
RETURNS bigint
LANGUAGE plpgsql
IMMUTABLE
SET search_path = pg_catalog
AS $$
DECLARE
  v_mime text := lower(trim(COALESCE(p_mime, '')));
BEGIN
  IF p_purpose = 'private' THEN
    RETURN 52428800;
  END IF;
  IF p_purpose = 'profile' THEN
    RETURN 5242880;
  END IF;
  IF p_purpose = 'banner' THEN
    RETURN 10485760;
  END IF;
  IF v_mime LIKE 'image/%' THEN
    RETURN 10485760;
  END IF;
  IF v_mime LIKE 'video/%' THEN
    RETURN 104857600;
  END IF;
  RETURN 26214400;
END;
$$;

CREATE OR REPLACE FUNCTION private.shared_mime_allowed(p_purpose text, p_mime text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = pg_catalog
AS $$
DECLARE
  v_mime text := lower(trim(COALESCE(p_mime, '')));
BEGIN
  IF p_purpose IN ('profile', 'banner') THEN
    RETURN v_mime IN ('image/jpeg', 'image/jpg', 'image/png', 'image/webp');
  END IF;
  IF p_purpose = 'private' THEN
    RETURN true;
  END IF;
  RETURN v_mime IN (
    'image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/heic',
    'video/mp4', 'video/quicktime', 'video/webm',
    'audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/wav', 'audio/aac', 'audio/ogg',
    'application/pdf',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );
END;
$$;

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
  v_reason text := NULL;
  v_limit bigint;
  v_name text;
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

  v_name := COALESCE(v_asset.original_filename, v_asset.storage_path, '');
  v_limit := private.upload_size_limit(p_purpose, p_mime_type);

  IF p_file_size IS NULL OR p_file_size <= 0 THEN
    RAISE EXCEPTION 'Invalid file size';
  END IF;

  IF p_file_size > v_limit THEN
    RAISE EXCEPTION 'File is too large';
  END IF;

  IF private.dangerous_upload_mime(p_mime_type)
     OR private.dangerous_upload_extension(v_name) THEN
    v_status := 'quarantined';
    v_reason := 'Dangerous or executable document blocked';
  ELSIF p_purpose <> 'private'
     AND (p_mime_type IS NULL OR char_length(trim(p_mime_type)) = 0) THEN
    v_status := 'quarantined';
    v_reason := 'Missing MIME type';
  ELSIF p_purpose <> 'private'
     AND NOT private.shared_mime_allowed(p_purpose, p_mime_type) THEN
    v_status := 'quarantined';
    v_reason := 'MIME type is not allowed for this upload purpose';
  ELSIF p_purpose IN ('profile', 'banner', 'chat', 'community', 'academic', 'document', 'post', 'status', 'sound')
     AND private.shared_mime_allowed(p_purpose, p_mime_type) THEN
    v_status := 'approved';
  END IF;

  PERFORM set_config('studly.allow_media_moderation', '1', true);

  UPDATE public.media_assets
  SET
    purpose = p_purpose,
    mime_type = p_mime_type,
    file_size = p_file_size,
    moderation_status = v_status,
    status = CASE
      WHEN v_status = 'quarantined' THEN 'flagged'
      WHEN v_status = 'approved' THEN 'uploaded'
      ELSE 'uploaded'
    END,
    secure_url = CASE
      WHEN v_status IN ('quarantined', 'rejected', 'flagged') THEN NULL
      ELSE secure_url
    END,
    updated_at = now()
  WHERE id = p_media_asset_id
  RETURNING * INTO v_asset;

  INSERT INTO public.media_moderation_events (
    media_asset_id, actor_id, event_type, reason, metadata
  )
  VALUES (
    v_asset.id,
    auth.uid(),
    CASE WHEN v_status = 'quarantined' THEN 'quarantined' ELSE 'submitted' END,
    v_reason,
    jsonb_build_object(
      'purpose', p_purpose,
      'mime_type', p_mime_type,
      'file_size', p_file_size,
      'moderation_status', v_status
    )
  );

  IF v_status = 'quarantined' THEN
    INSERT INTO public.moderation_queue (
      content_type, content_id, reporter_id, reason, status
    )
    VALUES (
      'media',
      v_asset.id,
      auth.uid(),
      COALESCE(v_reason, 'Upload quarantined by server validation'),
      'pending'
    );
  END IF;

  RETURN v_asset;
END;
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
      AND ma.moderation_status = 'approved'
      AND (
        ma.user_id = p_user_id
        OR public.is_studly_admin()
        OR EXISTS (
          SELECT 1 FROM public.academic_announcement_attachments aaa
          WHERE aaa.media_asset_id = ma.id
            AND private.can_read_academic_announcement(aaa.announcement_id)
        )
        OR EXISTS (
          SELECT 1 FROM public.course_assignment_attachments caa
          WHERE caa.media_asset_id = ma.id
            AND private.can_read_course_assignment(caa.assignment_id)
        )
        OR EXISTS (
          SELECT 1 FROM public.course_materials cm
          WHERE cm.media_asset_id = ma.id
            AND private.can_access_course_offering(cm.course_offering_id)
        )
        OR (
          ma.conversation_id IS NOT NULL
          AND public.is_conversation_member(ma.conversation_id, p_user_id)
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.can_deliver_media_asset(p_media_asset_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.can_deliver_media_asset(p_media_asset_id, auth.uid());
$$;

CREATE OR REPLACE FUNCTION private.storage_object_is_deliverable(p_bucket text, p_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
  SELECT
    public.is_studly_admin()
    OR NOT EXISTS (
      SELECT 1
      FROM public.media_assets ma
      WHERE ma.bucket = p_bucket
        AND ma.storage_path = p_name
        AND (
          ma.status = 'deleted'
          OR ma.moderation_status IN ('quarantined', 'rejected', 'flagged')
        )
    );
$$;
