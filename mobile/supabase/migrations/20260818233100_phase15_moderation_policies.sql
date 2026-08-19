-- Phase 15: moderation triggers, shared delivery policies, reports, review RPCs.

CREATE OR REPLACE FUNCTION private.protect_media_asset_moderation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
BEGIN
  IF private.media_moderation_allowed() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.moderation_status := 'pending';
    RETURN NEW;
  END IF;

  NEW.moderation_status := OLD.moderation_status;
  NEW.user_id := OLD.user_id;
  NEW.provider := OLD.provider;
  IF OLD.moderation_status IN ('quarantined', 'rejected', 'flagged') THEN
    NEW.secure_url := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_media_asset_moderation ON public.media_assets;
CREATE TRIGGER trg_protect_media_asset_moderation
BEFORE INSERT OR UPDATE ON public.media_assets
FOR EACH ROW
EXECUTE FUNCTION private.protect_media_asset_moderation();

CREATE OR REPLACE FUNCTION private.protect_media_moderation_events()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  RAISE EXCEPTION 'Media moderation events are immutable';
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_media_moderation_events ON public.media_moderation_events;
CREATE TRIGGER trg_protect_media_moderation_events
BEFORE UPDATE OR DELETE ON public.media_moderation_events
FOR EACH ROW
EXECUTE FUNCTION private.protect_media_moderation_events();

DROP POLICY IF EXISTS academic_announcement_media_read ON public.media_assets;
CREATE POLICY academic_announcement_media_read
ON public.media_assets FOR SELECT TO authenticated
USING (
  moderation_status = 'approved'
  AND status <> 'deleted'
  AND EXISTS (
    SELECT 1
    FROM public.academic_announcement_attachments aaa
    WHERE aaa.media_asset_id = media_assets.id
      AND private.can_read_academic_announcement(aaa.announcement_id)
  )
);

DROP POLICY IF EXISTS course_assignment_media_read ON public.media_assets;
CREATE POLICY course_assignment_media_read
ON public.media_assets FOR SELECT TO authenticated
USING (
  moderation_status = 'approved'
  AND status <> 'deleted'
  AND EXISTS (
    SELECT 1
    FROM public.course_assignment_attachments caa
    WHERE caa.media_asset_id = media_assets.id
      AND private.can_read_course_assignment(caa.assignment_id)
  )
);

DROP POLICY IF EXISTS course_material_media_read ON public.media_assets;
CREATE POLICY course_material_media_read
ON public.media_assets FOR SELECT TO authenticated
USING (
  moderation_status = 'approved'
  AND status <> 'deleted'
  AND EXISTS (
    SELECT 1
    FROM public.course_materials cm
    WHERE cm.media_asset_id = media_assets.id
      AND private.can_access_course_offering(cm.course_offering_id)
  )
);

DROP POLICY IF EXISTS "Avatar images are publicly accessible" ON storage.objects;
CREATE POLICY "Avatar images are publicly accessible"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'avatars'
  AND private.storage_object_is_deliverable(bucket_id, name)
);

DROP POLICY IF EXISTS "Banner images are publicly accessible" ON storage.objects;
CREATE POLICY "Banner images are publicly accessible"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'banners'
  AND private.storage_object_is_deliverable(bucket_id, name)
);

DROP POLICY IF EXISTS "Community media publicly accessible" ON storage.objects;
CREATE POLICY "Community media publicly accessible"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'community-media'
  AND private.storage_object_is_deliverable(bucket_id, name)
);

DROP POLICY IF EXISTS post_media_public_read ON storage.objects;
CREATE POLICY post_media_public_read
ON storage.objects FOR SELECT
USING (
  bucket_id = 'post-media'
  AND private.storage_object_is_deliverable(bucket_id, name)
);

DROP POLICY IF EXISTS status_media_select ON storage.objects;
CREATE POLICY status_media_select
ON storage.objects FOR SELECT
USING (
  bucket_id = 'status-media'
  AND private.storage_object_is_deliverable(bucket_id, name)
);

DROP POLICY IF EXISTS chat_media_select ON storage.objects;
CREATE POLICY chat_media_select
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'chat-media'
  AND private.storage_object_is_deliverable(bucket_id, name)
  AND (
    (storage.foldername(name))[1] = (SELECT auth.uid())::text
    OR owner_id = (SELECT auth.uid())::text
    OR EXISTS (
      SELECT 1
      FROM public.media_assets ma
      WHERE ma.bucket = 'chat-media'
        AND ma.storage_path = name
        AND ma.moderation_status = 'approved'
        AND public.is_conversation_member(ma.conversation_id, (SELECT auth.uid()))
    )
  )
);

DROP POLICY IF EXISTS academic_announcement_files_select ON storage.objects;
CREATE POLICY academic_announcement_files_select
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'private-files'
  AND private.storage_object_is_deliverable(bucket_id, name)
  AND EXISTS (
    SELECT 1
    FROM public.media_assets ma
    JOIN public.academic_announcement_attachments aaa ON aaa.media_asset_id = ma.id
    WHERE ma.bucket = objects.bucket_id
      AND ma.storage_path = objects.name
      AND ma.moderation_status = 'approved'
      AND private.can_read_academic_announcement(aaa.announcement_id)
  )
);

DROP POLICY IF EXISTS course_assignment_files_select ON storage.objects;
CREATE POLICY course_assignment_files_select
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'private-files'
  AND private.storage_object_is_deliverable(bucket_id, name)
  AND EXISTS (
    SELECT 1
    FROM public.media_assets ma
    JOIN public.course_assignment_attachments caa ON caa.media_asset_id = ma.id
    WHERE ma.bucket = objects.bucket_id
      AND ma.storage_path = objects.name
      AND ma.moderation_status = 'approved'
      AND private.can_read_course_assignment(caa.assignment_id)
  )
);

DROP POLICY IF EXISTS course_material_files_select ON storage.objects;
CREATE POLICY course_material_files_select
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'private-files'
  AND private.storage_object_is_deliverable(bucket_id, name)
  AND EXISTS (
    SELECT 1
    FROM public.media_assets ma
    JOIN public.course_materials cm ON cm.media_asset_id = ma.id
    WHERE ma.bucket = objects.bucket_id
      AND ma.storage_path = objects.name
      AND ma.moderation_status = 'approved'
      AND private.can_access_course_offering(cm.course_offering_id)
  )
);
