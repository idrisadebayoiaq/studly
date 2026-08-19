-- Phase 8: lecturer workspace helpers and controlled course notices.

CREATE TABLE public.course_notices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  course_offering_id uuid NOT NULL,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 4000),
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT course_notices_offering_scope_fkey
    FOREIGN KEY (course_offering_id, institution_id)
    REFERENCES public.course_offerings(id, institution_id)
    ON DELETE CASCADE
);

CREATE INDEX course_notices_offering_created_idx
ON public.course_notices (course_offering_id, created_at DESC);
CREATE INDEX course_notices_author_idx
ON public.course_notices (author_id);
CREATE INDEX course_notices_institution_idx
ON public.course_notices (institution_id);

CREATE TRIGGER course_notices_updated_at
BEFORE UPDATE ON public.course_notices
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

ALTER TABLE public.course_notices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.course_notices FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.course_notices TO authenticated;

CREATE POLICY course_notices_read
ON public.course_notices FOR SELECT TO authenticated
USING (
  (
    status = 'published'
    AND private.can_access_course_offering(course_offering_id)
  )
  OR private.can_manage_course_offering(course_offering_id)
);

CREATE POLICY course_notices_manager_insert
ON public.course_notices FOR INSERT TO authenticated
WITH CHECK (
  private.can_manage_course_offering(course_offering_id)
  AND author_id = (SELECT auth.uid())
  AND status = 'published'
);

CREATE POLICY course_notices_manager_update
ON public.course_notices FOR UPDATE TO authenticated
USING (private.can_manage_course_offering(course_offering_id))
WITH CHECK (private.can_manage_course_offering(course_offering_id));

CREATE OR REPLACE FUNCTION private.list_my_managed_offerings()
RETURNS SETOF public.course_offerings
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, private
AS $$
  SELECT co.*
  FROM public.course_offerings co
  WHERE auth.uid() IS NOT NULL
    AND private.can_manage_course_offering(co.id, auth.uid())
  ORDER BY co.updated_at DESC, co.created_at DESC;
$$;

CREATE OR REPLACE FUNCTION private.publish_course_notice(
  p_offering_id uuid,
  p_title text,
  p_body text
)
RETURNS public.course_notices
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  offering public.course_offerings;
  notice public.course_notices;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT private.can_manage_course_offering(p_offering_id, caller) THEN
    RAISE EXCEPTION 'Not authorized to publish course notices';
  END IF;
  IF char_length(trim(p_title)) NOT BETWEEN 1 AND 160
    OR char_length(trim(p_body)) NOT BETWEEN 1 AND 4000 THEN
    RAISE EXCEPTION 'Notice title or body is invalid';
  END IF;

  SELECT * INTO offering FROM public.course_offerings WHERE id = p_offering_id;
  IF offering.id IS NULL OR offering.status NOT IN ('open', 'active') THEN
    RAISE EXCEPTION 'Course offering is unavailable';
  END IF;

  INSERT INTO public.course_notices (
    institution_id, course_offering_id, author_id, title, body, status
  )
  VALUES (
    offering.institution_id, offering.id, caller,
    trim(p_title), trim(p_body), 'published'
  )
  RETURNING * INTO notice;
  RETURN notice;
END;
$$;

CREATE OR REPLACE FUNCTION private.archive_course_notice(p_notice_id uuid)
RETURNS public.course_notices
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  notice public.course_notices;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO notice FROM public.course_notices WHERE id = p_notice_id FOR UPDATE;
  IF notice.id IS NULL THEN RAISE EXCEPTION 'Notice not found'; END IF;
  IF NOT private.can_manage_course_offering(notice.course_offering_id, caller) THEN
    RAISE EXCEPTION 'Not authorized to archive this notice';
  END IF;
  UPDATE public.course_notices
  SET status = 'archived'
  WHERE id = notice.id
  RETURNING * INTO notice;
  RETURN notice;
END;
$$;

-- Ensure lecturer/TA staff assignment still requires verified matching affiliation
-- and keeps institution lecturer role active for workspace entry.
CREATE OR REPLACE FUNCTION private.assign_course_staff(
  p_offering_id uuid,
  p_user_id uuid,
  p_staff_role text
)
RETURNS public.course_staff_assignments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  offering public.course_offerings;
  result public.course_staff_assignments;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_staff_role NOT IN ('lecturer', 'teaching_assistant', 'course_representative') THEN
    RAISE EXCEPTION 'Invalid course staff role';
  END IF;
  SELECT * INTO offering FROM public.course_offerings WHERE id = p_offering_id;
  IF offering.id IS NULL THEN RAISE EXCEPTION 'Course offering not found'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.programmes p
    WHERE p.id = offering.programme_id
      AND public.has_academic_role(
        ARRAY['institution_admin', 'department_admin'],
        offering.institution_id, p.faculty_id, p.department_id,
        offering.programme_id, offering.id
      )
  ) THEN
    RAISE EXCEPTION 'Not authorized to assign course staff';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.profile_affiliations pa
    WHERE pa.user_id = p_user_id
      AND pa.institution_id = offering.institution_id
      AND pa.status = 'verified'
      AND (
        (p_staff_role IN ('lecturer', 'teaching_assistant') AND pa.affiliation_type IN ('lecturer', 'staff'))
        OR (p_staff_role = 'course_representative' AND pa.affiliation_type = 'student')
      )
  ) THEN
    RAISE EXCEPTION 'User lacks a verified matching affiliation';
  END IF;

  INSERT INTO public.course_staff_assignments (
    institution_id, course_offering_id, user_id, staff_role, assigned_by
  )
  VALUES (
    offering.institution_id, offering.id, p_user_id, p_staff_role, caller
  )
  ON CONFLICT (course_offering_id, user_id, staff_role) DO UPDATE
  SET status = 'active', assigned_by = caller, assigned_at = now(), ended_at = NULL
  RETURNING * INTO result;

  IF p_staff_role IN ('lecturer', 'teaching_assistant') THEN
    UPDATE public.role_assignments
    SET
      status = 'active',
      granted_by = caller,
      granted_at = COALESCE(granted_at, now()),
      expires_at = NULL
    WHERE user_id = p_user_id
      AND institution_id = offering.institution_id
      AND role = 'lecturer'
      AND faculty_id IS NULL
      AND department_id IS NULL
      AND programme_id IS NULL
      AND course_offering_id IS NULL
      AND status IN ('pending', 'active', 'suspended');

    IF NOT FOUND THEN
      INSERT INTO public.role_assignments (
        user_id, role, institution_id, status, granted_by, granted_at
      )
      VALUES (
        p_user_id, 'lecturer', offering.institution_id, 'active', caller, now()
      );
    END IF;
  END IF;

  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_my_managed_offerings()
RETURNS SETOF public.course_offerings
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT * FROM private.list_my_managed_offerings(); $$;

CREATE OR REPLACE FUNCTION public.publish_course_notice(
  p_offering_id uuid, p_title text, p_body text
)
RETURNS public.course_notices
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.publish_course_notice(p_offering_id, p_title, p_body); $$;

CREATE OR REPLACE FUNCTION public.archive_course_notice(p_notice_id uuid)
RETURNS public.course_notices
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.archive_course_notice(p_notice_id); $$;

REVOKE ALL ON FUNCTION private.list_my_managed_offerings() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.publish_course_notice(uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.archive_course_notice(uuid) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.list_my_managed_offerings() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.publish_course_notice(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.archive_course_notice(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_my_managed_offerings() TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_course_notice(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.archive_course_notice(uuid) TO authenticated;
