-- Phase 9 follow-up: fix INVOKER wrapper grants, notification mutability,
-- and authorized media metadata access for course/announcement attachments.

-- Public wrappers are SECURITY INVOKER. Authenticated callers need EXECUTE on
-- the private helpers they invoke. private schema is not exposed via PostgREST.
GRANT EXECUTE ON FUNCTION private.publish_academic_announcement(
  uuid, text, uuid, text, text, text, timestamptz, uuid[]
) TO authenticated;
GRANT EXECUTE ON FUNCTION private.archive_academic_announcement(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.change_course_schedule(
  uuid, integer, time, time, text, text, text, text, text, timestamptz, uuid[]
) TO authenticated;
GRANT EXECUTE ON FUNCTION private.fan_out_academic_announcement(uuid) TO authenticated;

GRANT EXECUTE ON FUNCTION private.list_my_managed_offerings() TO authenticated;
GRANT EXECUTE ON FUNCTION private.publish_course_notice(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.archive_course_notice(uuid) TO authenticated;

GRANT EXECUTE ON FUNCTION private.request_course_enrollment(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.create_course_join_code(uuid, timestamptz, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION private.redeem_course_join_code(text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.review_course_enrollment(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.assign_course_staff(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.withdraw_course_enrollment(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.revoke_course_join_code(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.end_course_staff_assignment(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.admin_enroll_student(uuid, uuid) TO authenticated;

-- Notifications: recipients may only read and mark-as-read.
DROP POLICY IF EXISTS notifications_own ON public.notifications;

CREATE POLICY notifications_select_own
ON public.notifications FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE POLICY notifications_update_own
ON public.notifications FOR UPDATE TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION private.enforce_notification_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id
    OR NEW.type IS DISTINCT FROM OLD.type
    OR NEW.title IS DISTINCT FROM OLD.title
    OR NEW.body IS DISTINCT FROM OLD.body
    OR NEW.data IS DISTINCT FROM OLD.data
    OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Notifications are immutable except read_at';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS notifications_immutable_trg ON public.notifications;
CREATE TRIGGER notifications_immutable_trg
BEFORE UPDATE ON public.notifications
FOR EACH ROW EXECUTE FUNCTION private.enforce_notification_immutability();

-- INSERT remains RLS-gated (admin-only policy + SECURITY DEFINER fan-out).
-- Recipients cannot forge rows because there is no self-insert policy.
REVOKE DELETE ON public.notifications FROM authenticated;
GRANT SELECT, INSERT, UPDATE ON public.notifications TO authenticated;

-- Enrolled/manageable course recipients can resolve material asset metadata.
CREATE POLICY course_material_media_read
ON public.media_assets FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.course_materials cm
    WHERE cm.media_asset_id = media_assets.id
      AND private.can_access_course_offering(cm.course_offering_id)
  )
);

-- Allow authorized recipients to read private course-material objects.
CREATE POLICY course_material_files_select
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'private-files'
  AND EXISTS (
    SELECT 1
    FROM public.media_assets ma
    JOIN public.course_materials cm ON cm.media_asset_id = ma.id
    WHERE ma.bucket = storage.objects.bucket_id
      AND ma.storage_path = storage.objects.name
      AND private.can_access_course_offering(cm.course_offering_id)
  )
);
