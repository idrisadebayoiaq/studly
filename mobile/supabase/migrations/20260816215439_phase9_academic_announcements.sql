-- Phase 9: institution-scoped official announcements and audited schedule changes.

CREATE TABLE public.academic_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  scope_type text NOT NULL
    CHECK (scope_type IN ('institution', 'faculty', 'department', 'programme', 'course')),
  faculty_id uuid,
  department_id uuid,
  programme_id uuid,
  course_offering_id uuid,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 180),
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 6000),
  category text NOT NULL DEFAULT 'general'
    CHECK (category IN ('general', 'urgent', 'schedule_change', 'deadline', 'event')),
  status text NOT NULL DEFAULT 'published'
    CHECK (status IN ('published', 'archived')),
  published_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_announcements_faculty_scope_fkey
    FOREIGN KEY (faculty_id, institution_id)
    REFERENCES public.faculties(id, institution_id) ON DELETE CASCADE,
  CONSTRAINT academic_announcements_department_scope_fkey
    FOREIGN KEY (department_id, institution_id, faculty_id)
    REFERENCES public.departments(id, institution_id, faculty_id) ON DELETE CASCADE,
  CONSTRAINT academic_announcements_programme_scope_fkey
    FOREIGN KEY (programme_id, institution_id)
    REFERENCES public.programmes(id, institution_id) ON DELETE CASCADE,
  CONSTRAINT academic_announcements_offering_scope_fkey
    FOREIGN KEY (course_offering_id, institution_id)
    REFERENCES public.course_offerings(id, institution_id) ON DELETE CASCADE,
  CONSTRAINT academic_announcements_scope_shape_check CHECK (
    (scope_type = 'institution'
      AND faculty_id IS NULL AND department_id IS NULL
      AND programme_id IS NULL AND course_offering_id IS NULL)
    OR
    (scope_type = 'faculty'
      AND faculty_id IS NOT NULL AND department_id IS NULL
      AND programme_id IS NULL AND course_offering_id IS NULL)
    OR
    (scope_type = 'department'
      AND faculty_id IS NOT NULL AND department_id IS NOT NULL
      AND programme_id IS NULL AND course_offering_id IS NULL)
    OR
    (scope_type = 'programme'
      AND faculty_id IS NOT NULL AND department_id IS NOT NULL
      AND programme_id IS NOT NULL AND course_offering_id IS NULL)
    OR
    (scope_type = 'course'
      AND faculty_id IS NOT NULL AND department_id IS NOT NULL
      AND programme_id IS NOT NULL AND course_offering_id IS NOT NULL)
  ),
  CHECK (expires_at IS NULL OR expires_at > published_at)
);

CREATE TABLE public.academic_announcement_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  announcement_id uuid NOT NULL
    REFERENCES public.academic_announcements(id) ON DELETE CASCADE,
  media_asset_id uuid NOT NULL REFERENCES public.media_assets(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (announcement_id, media_asset_id)
);

CREATE TABLE public.academic_announcement_deliveries (
  announcement_id uuid NOT NULL
    REFERENCES public.academic_announcements(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  delivered_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (announcement_id, user_id)
);

CREATE TABLE public.course_schedule_change_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  course_offering_id uuid NOT NULL,
  course_meeting_id uuid NOT NULL REFERENCES public.course_meetings(id) ON DELETE CASCADE,
  announcement_id uuid NOT NULL
    REFERENCES public.academic_announcements(id) ON DELETE RESTRICT,
  changed_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  reason text NOT NULL CHECK (char_length(trim(reason)) BETWEEN 1 AND 1000),
  old_values jsonb NOT NULL,
  new_values jsonb NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT course_schedule_audit_offering_scope_fkey
    FOREIGN KEY (course_offering_id, institution_id)
    REFERENCES public.course_offerings(id, institution_id) ON DELETE CASCADE
);

CREATE INDEX academic_announcements_feed_idx
ON public.academic_announcements (institution_id, status, published_at DESC);
CREATE INDEX academic_announcements_scope_idx
ON public.academic_announcements (
  institution_id, faculty_id, department_id, programme_id, course_offering_id
);
CREATE INDEX academic_announcement_attachments_asset_idx
ON public.academic_announcement_attachments (media_asset_id);
CREATE INDEX academic_announcement_deliveries_user_idx
ON public.academic_announcement_deliveries (user_id, delivered_at DESC);
CREATE INDEX course_schedule_audit_offering_idx
ON public.course_schedule_change_audit (course_offering_id, changed_at DESC);

CREATE TRIGGER academic_announcements_updated_at
BEFORE UPDATE ON public.academic_announcements
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE OR REPLACE FUNCTION private.can_manage_academic_announcement(
  p_announcement_id uuid,
  p_user_id uuid DEFAULT auth.uid()
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, private
AS $$
  SELECT p_user_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.academic_announcements a
    WHERE a.id = p_announcement_id
      AND (
        (a.scope_type = 'course'
          AND private.can_manage_course_offering(a.course_offering_id, p_user_id))
        OR
        (p_user_id = auth.uid() AND public.has_academic_role(
          ARRAY['institution_admin', 'faculty_admin', 'department_admin'],
          a.institution_id,
          a.faculty_id,
          a.department_id,
          a.programme_id,
          a.course_offering_id
        ))
      )
  );
$$;

CREATE OR REPLACE FUNCTION private.can_read_academic_announcement(
  p_announcement_id uuid,
  p_user_id uuid DEFAULT auth.uid()
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, private
AS $$
  SELECT p_user_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.academic_announcements a
    WHERE a.id = p_announcement_id
      AND (
        private.can_manage_academic_announcement(a.id, p_user_id)
        OR (
          a.status = 'published'
          AND (a.expires_at IS NULL OR a.expires_at > now())
          AND (
            (a.scope_type = 'course'
              AND private.can_access_course_offering(a.course_offering_id, p_user_id))
            OR EXISTS (
              SELECT 1
              FROM public.profile_affiliations pa
              WHERE pa.user_id = p_user_id
                AND pa.institution_id = a.institution_id
                AND pa.status = 'verified'
                AND (pa.valid_to IS NULL OR pa.valid_to >= current_date)
                AND (
                  a.scope_type = 'institution'
                  OR (a.scope_type = 'faculty' AND pa.faculty_id = a.faculty_id)
                  OR (a.scope_type = 'department' AND pa.department_id = a.department_id)
                  OR (a.scope_type = 'programme' AND pa.programme_id = a.programme_id)
                )
            )
          )
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION private.fan_out_academic_announcement(
  p_announcement_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  target public.academic_announcements;
  inserted_count integer;
BEGIN
  SELECT * INTO target
  FROM public.academic_announcements
  WHERE id = p_announcement_id AND status = 'published';
  IF target.id IS NULL THEN
    RAISE EXCEPTION 'Published announcement not found';
  END IF;

  IF target.scope_type = 'course' THEN
    INSERT INTO public.academic_announcement_deliveries (announcement_id, user_id)
    SELECT target.id, ce.user_id
    FROM public.course_enrollments ce
    WHERE ce.course_offering_id = target.course_offering_id
      AND ce.institution_id = target.institution_id
      AND ce.status = 'enrolled'
    ON CONFLICT DO NOTHING;
  ELSE
    INSERT INTO public.academic_announcement_deliveries (announcement_id, user_id)
    SELECT DISTINCT target.id, pa.user_id
    FROM public.profile_affiliations pa
    JOIN public.profiles p ON p.id = pa.user_id
    WHERE pa.institution_id = target.institution_id
      AND pa.affiliation_type = 'student'
      AND pa.status = 'verified'
      AND (pa.valid_to IS NULL OR pa.valid_to >= current_date)
      AND p.account_status = 'active'
      AND (
        target.scope_type = 'institution'
        OR (target.scope_type = 'faculty' AND pa.faculty_id = target.faculty_id)
        OR (target.scope_type = 'department' AND pa.department_id = target.department_id)
        OR (target.scope_type = 'programme' AND pa.programme_id = target.programme_id)
      )
    ON CONFLICT DO NOTHING;
  END IF;

  INSERT INTO public.notifications (user_id, type, title, body, data)
  SELECT
    d.user_id,
    'academic_announcement',
    target.title,
    CASE
      WHEN target.category = 'schedule_change' THEN 'Official schedule update'
      WHEN target.category = 'urgent' THEN 'Urgent official announcement'
      ELSE 'Official academic announcement'
    END,
    jsonb_build_object(
      'announcement_id', target.id,
      'institution_id', target.institution_id,
      'scope_type', target.scope_type,
      'course_offering_id', target.course_offering_id
    )
  FROM public.academic_announcement_deliveries d
  WHERE d.announcement_id = target.id;

  GET DIAGNOSTICS inserted_count = ROW_COUNT;
  RETURN inserted_count;
END;
$$;

CREATE OR REPLACE FUNCTION private.publish_academic_announcement(
  p_institution_id uuid,
  p_scope_type text,
  p_scope_id uuid,
  p_title text,
  p_body text,
  p_category text DEFAULT 'general',
  p_expires_at timestamptz DEFAULT NULL,
  p_media_asset_ids uuid[] DEFAULT '{}'::uuid[]
)
RETURNS public.academic_announcements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  target public.academic_announcements;
  target_faculty_id uuid;
  target_department_id uuid;
  target_programme_id uuid;
  target_offering_id uuid;
  invalid_asset_count integer;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_scope_type NOT IN ('institution', 'faculty', 'department', 'programme', 'course') THEN
    RAISE EXCEPTION 'Invalid announcement scope';
  END IF;
  IF char_length(trim(p_title)) NOT BETWEEN 1 AND 180
    OR char_length(trim(p_body)) NOT BETWEEN 1 AND 6000 THEN
    RAISE EXCEPTION 'Announcement title or body is invalid';
  END IF;
  IF p_category NOT IN ('general', 'urgent', 'schedule_change', 'deadline', 'event') THEN
    RAISE EXCEPTION 'Invalid announcement category';
  END IF;
  IF p_expires_at IS NOT NULL AND p_expires_at <= now() THEN
    RAISE EXCEPTION 'Expiry must be in the future';
  END IF;
  IF coalesce(array_length(p_media_asset_ids, 1), 0) > 5 THEN
    RAISE EXCEPTION 'At most five attachments are allowed';
  END IF;

  IF p_scope_type = 'faculty' THEN
    SELECT id INTO target_faculty_id
    FROM public.faculties
    WHERE id = p_scope_id AND institution_id = p_institution_id AND status = 'active';
  ELSIF p_scope_type = 'department' THEN
    SELECT id, faculty_id INTO target_department_id, target_faculty_id
    FROM public.departments
    WHERE id = p_scope_id AND institution_id = p_institution_id AND status = 'active';
  ELSIF p_scope_type = 'programme' THEN
    SELECT id, department_id, faculty_id
    INTO target_programme_id, target_department_id, target_faculty_id
    FROM public.programmes
    WHERE id = p_scope_id AND institution_id = p_institution_id AND status = 'active';
  ELSIF p_scope_type = 'course' THEN
    SELECT co.id, co.programme_id, p.department_id, p.faculty_id
    INTO target_offering_id, target_programme_id, target_department_id, target_faculty_id
    FROM public.course_offerings co
    JOIN public.programmes p ON p.id = co.programme_id
    WHERE co.id = p_scope_id
      AND co.institution_id = p_institution_id
      AND co.status IN ('open', 'active');
  END IF;

  IF p_scope_type <> 'institution' AND coalesce(
    target_faculty_id, target_department_id, target_programme_id, target_offering_id
  ) IS NULL THEN
    RAISE EXCEPTION 'Announcement scope was not found in this institution';
  END IF;

  IF p_scope_type = 'course' THEN
    IF NOT private.can_manage_course_offering(target_offering_id, caller) THEN
      RAISE EXCEPTION 'Not authorized to publish for this course';
    END IF;
  ELSIF NOT public.has_academic_role(
    ARRAY['institution_admin', 'faculty_admin', 'department_admin'],
    p_institution_id,
    target_faculty_id,
    target_department_id,
    target_programme_id,
    NULL
  ) THEN
    RAISE EXCEPTION 'Not authorized to publish for this scope';
  END IF;

  SELECT count(*) INTO invalid_asset_count
  FROM unnest(p_media_asset_ids) asset_id
  LEFT JOIN public.media_assets ma ON ma.id = asset_id
  WHERE ma.id IS NULL
    OR ma.user_id <> caller
    OR ma.provider <> 'supabase'
    OR ma.purpose NOT IN ('academic', 'document')
    OR ma.status = 'deleted';
  IF invalid_asset_count > 0 THEN
    RAISE EXCEPTION 'One or more attachments are unavailable';
  END IF;

  INSERT INTO public.academic_announcements (
    institution_id, scope_type, faculty_id, department_id, programme_id,
    course_offering_id, author_id, title, body, category, expires_at
  ) VALUES (
    p_institution_id, p_scope_type, target_faculty_id, target_department_id,
    target_programme_id, target_offering_id, caller, trim(p_title), trim(p_body),
    p_category, p_expires_at
  )
  RETURNING * INTO target;

  INSERT INTO public.academic_announcement_attachments (announcement_id, media_asset_id)
  SELECT target.id, asset_id FROM unnest(p_media_asset_ids) asset_id
  ON CONFLICT DO NOTHING;

  PERFORM private.fan_out_academic_announcement(target.id);
  RETURN target;
END;
$$;

CREATE OR REPLACE FUNCTION private.archive_academic_announcement(
  p_announcement_id uuid
)
RETURNS public.academic_announcements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  target public.academic_announcements;
BEGIN
  IF NOT private.can_manage_academic_announcement(p_announcement_id) THEN
    RAISE EXCEPTION 'Not authorized to archive this announcement';
  END IF;
  UPDATE public.academic_announcements
  SET status = 'archived'
  WHERE id = p_announcement_id
  RETURNING * INTO target;
  RETURN target;
END;
$$;

CREATE OR REPLACE FUNCTION private.change_course_schedule(
  p_meeting_id uuid,
  p_day_of_week integer,
  p_start_time time,
  p_end_time time,
  p_timezone text,
  p_room text,
  p_reason text,
  p_title text,
  p_body text,
  p_expires_at timestamptz DEFAULT NULL,
  p_media_asset_ids uuid[] DEFAULT '{}'::uuid[]
)
RETURNS public.course_schedule_change_audit
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  meeting public.course_meetings;
  changed_meeting public.course_meetings;
  announcement public.academic_announcements;
  audit_row public.course_schedule_change_audit;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_day_of_week NOT BETWEEN 0 AND 6 OR p_end_time <= p_start_time THEN
    RAISE EXCEPTION 'Invalid meeting time';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = p_timezone) THEN
    RAISE EXCEPTION 'Invalid timezone';
  END IF;
  IF char_length(trim(p_reason)) NOT BETWEEN 1 AND 1000 THEN
    RAISE EXCEPTION 'A schedule-change reason is required';
  END IF;

  SELECT * INTO meeting
  FROM public.course_meetings
  WHERE id = p_meeting_id
  FOR UPDATE;
  IF meeting.id IS NULL THEN RAISE EXCEPTION 'Course meeting not found'; END IF;
  IF NOT private.can_manage_course_offering(meeting.course_offering_id, caller) THEN
    RAISE EXCEPTION 'Not authorized to change this schedule';
  END IF;

  UPDATE public.course_meetings
  SET day_of_week = p_day_of_week,
      start_time = p_start_time,
      end_time = p_end_time,
      timezone = p_timezone,
      room = NULLIF(trim(p_room), '')
  WHERE id = meeting.id
  RETURNING * INTO changed_meeting;

  announcement := private.publish_academic_announcement(
    meeting.institution_id,
    'course',
    meeting.course_offering_id,
    p_title,
    p_body,
    'schedule_change',
    p_expires_at,
    p_media_asset_ids
  );

  INSERT INTO public.course_schedule_change_audit (
    institution_id, course_offering_id, course_meeting_id, announcement_id,
    changed_by, reason, old_values, new_values
  ) VALUES (
    meeting.institution_id, meeting.course_offering_id, meeting.id, announcement.id,
    caller, trim(p_reason), to_jsonb(meeting), to_jsonb(changed_meeting)
  )
  RETURNING * INTO audit_row;

  RETURN audit_row;
END;
$$;

ALTER TABLE public.academic_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_announcement_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_announcement_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_schedule_change_audit ENABLE ROW LEVEL SECURITY;

-- Existing meetings may be created directly, but changes must use the audited RPC.
REVOKE UPDATE, DELETE ON public.course_meetings FROM authenticated;
DROP POLICY IF EXISTS course_meetings_manager_update ON public.course_meetings;
DROP POLICY IF EXISTS course_meetings_manager_delete ON public.course_meetings;

REVOKE ALL ON public.academic_announcements FROM anon, authenticated;
REVOKE ALL ON public.academic_announcement_attachments FROM anon, authenticated;
REVOKE ALL ON public.academic_announcement_deliveries FROM anon, authenticated;
REVOKE ALL ON public.course_schedule_change_audit FROM anon, authenticated;
GRANT SELECT ON public.academic_announcements TO authenticated;
GRANT SELECT ON public.academic_announcement_attachments TO authenticated;
GRANT SELECT ON public.academic_announcement_deliveries TO authenticated;
GRANT SELECT ON public.course_schedule_change_audit TO authenticated;

CREATE POLICY academic_announcements_read
ON public.academic_announcements FOR SELECT TO authenticated
USING (private.can_read_academic_announcement(id));

CREATE POLICY academic_announcement_attachments_read
ON public.academic_announcement_attachments FOR SELECT TO authenticated
USING (private.can_read_academic_announcement(announcement_id));

CREATE POLICY academic_announcement_deliveries_read
ON public.academic_announcement_deliveries FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR private.can_manage_academic_announcement(announcement_id)
);

CREATE POLICY course_schedule_change_audit_read
ON public.course_schedule_change_audit FOR SELECT TO authenticated
USING (private.can_manage_course_offering(course_offering_id));

-- Let authorized recipients generate signed URLs for private official attachments.
CREATE POLICY academic_announcement_files_select
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'private-files'
  AND EXISTS (
    SELECT 1
    FROM public.media_assets ma
    JOIN public.academic_announcement_attachments aaa ON aaa.media_asset_id = ma.id
    WHERE ma.bucket = storage.objects.bucket_id
      AND ma.storage_path = storage.objects.name
      AND private.can_read_academic_announcement(aaa.announcement_id)
  )
);

CREATE OR REPLACE FUNCTION public.publish_academic_announcement(
  p_institution_id uuid,
  p_scope_type text,
  p_scope_id uuid,
  p_title text,
  p_body text,
  p_category text DEFAULT 'general',
  p_expires_at timestamptz DEFAULT NULL,
  p_media_asset_ids uuid[] DEFAULT '{}'::uuid[]
)
RETURNS public.academic_announcements
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$
  SELECT private.publish_academic_announcement(
    p_institution_id, p_scope_type, p_scope_id, p_title, p_body,
    p_category, p_expires_at, p_media_asset_ids
  );
$$;

CREATE OR REPLACE FUNCTION public.archive_academic_announcement(p_announcement_id uuid)
RETURNS public.academic_announcements
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.archive_academic_announcement(p_announcement_id); $$;

CREATE OR REPLACE FUNCTION public.change_course_schedule(
  p_meeting_id uuid,
  p_day_of_week integer,
  p_start_time time,
  p_end_time time,
  p_timezone text,
  p_room text,
  p_reason text,
  p_title text,
  p_body text,
  p_expires_at timestamptz DEFAULT NULL,
  p_media_asset_ids uuid[] DEFAULT '{}'::uuid[]
)
RETURNS public.course_schedule_change_audit
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$
  SELECT private.change_course_schedule(
    p_meeting_id, p_day_of_week, p_start_time, p_end_time, p_timezone,
    p_room, p_reason, p_title, p_body, p_expires_at, p_media_asset_ids
  );
$$;

REVOKE ALL ON FUNCTION private.can_manage_academic_announcement(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.can_read_academic_announcement(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.fan_out_academic_announcement(uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.publish_academic_announcement(
  uuid, text, uuid, text, text, text, timestamptz, uuid[]
) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.archive_academic_announcement(uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.change_course_schedule(
  uuid, integer, time, time, text, text, text, text, text, timestamptz, uuid[]
) FROM PUBLIC, anon, authenticated;
-- These helpers are referenced by RLS; private is not an exposed API schema.
GRANT EXECUTE ON FUNCTION private.can_manage_academic_announcement(uuid, uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_read_academic_announcement(uuid, uuid)
  TO authenticated;

REVOKE ALL ON FUNCTION public.publish_academic_announcement(
  uuid, text, uuid, text, text, text, timestamptz, uuid[]
) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.archive_academic_announcement(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.change_course_schedule(
  uuid, integer, time, time, text, text, text, text, text, timestamptz, uuid[]
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.publish_academic_announcement(
  uuid, text, uuid, text, text, text, timestamptz, uuid[]
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.archive_academic_announcement(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.change_course_schedule(
  uuid, integer, time, time, text, text, text, text, text, timestamptz, uuid[]
) TO authenticated;
