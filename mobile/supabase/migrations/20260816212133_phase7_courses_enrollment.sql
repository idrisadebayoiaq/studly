-- Phase 7: institution-scoped course delivery and server-authoritative enrollment.

CREATE TABLE public.course_staff_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  course_offering_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  staff_role text NOT NULL CHECK (staff_role IN ('lecturer', 'teaching_assistant', 'course_representative')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'ended')),
  assigned_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  CONSTRAINT course_staff_assignments_offering_scope_fkey
    FOREIGN KEY (course_offering_id, institution_id)
    REFERENCES public.course_offerings(id, institution_id)
    ON DELETE CASCADE,
  UNIQUE (course_offering_id, user_id, staff_role),
  UNIQUE (id, institution_id)
);

CREATE TABLE public.course_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  course_offering_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('requested', 'enrolled', 'rejected', 'withdrawn', 'removed')),
  enrollment_source text NOT NULL CHECK (enrollment_source IN ('open', 'join_code', 'approval', 'admin')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  enrolled_at timestamptz,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT course_enrollments_offering_scope_fkey
    FOREIGN KEY (course_offering_id, institution_id)
    REFERENCES public.course_offerings(id, institution_id)
    ON DELETE CASCADE,
  UNIQUE (course_offering_id, user_id),
  UNIQUE (id, institution_id)
);

CREATE TABLE public.course_join_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  course_offering_id uuid NOT NULL,
  code_hash text NOT NULL UNIQUE,
  code_hint text NOT NULL,
  max_uses integer CHECK (max_uses IS NULL OR max_uses > 0),
  use_count integer NOT NULL DEFAULT 0 CHECK (use_count >= 0),
  expires_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked', 'expired')),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  CONSTRAINT course_join_codes_offering_scope_fkey
    FOREIGN KEY (course_offering_id, institution_id)
    REFERENCES public.course_offerings(id, institution_id)
    ON DELETE CASCADE,
  CHECK (expires_at > created_at)
);

CREATE TABLE public.course_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  course_offering_id uuid NOT NULL,
  media_asset_id uuid NOT NULL REFERENCES public.media_assets(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
  description text,
  material_type text NOT NULL DEFAULT 'document'
    CHECK (material_type IN ('document', 'slide', 'video', 'audio', 'link', 'other')),
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  published_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT course_materials_offering_scope_fkey
    FOREIGN KEY (course_offering_id, institution_id)
    REFERENCES public.course_offerings(id, institution_id)
    ON DELETE CASCADE
);

CREATE TABLE public.course_meetings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  course_offering_id uuid NOT NULL,
  day_of_week integer NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time time NOT NULL,
  end_time time NOT NULL,
  timezone text NOT NULL DEFAULT 'UTC',
  room text,
  meeting_type text NOT NULL DEFAULT 'lecture'
    CHECK (meeting_type IN ('lecture', 'tutorial', 'laboratory', 'seminar', 'online')),
  starts_on date,
  ends_on date,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT course_meetings_offering_scope_fkey
    FOREIGN KEY (course_offering_id, institution_id)
    REFERENCES public.course_offerings(id, institution_id)
    ON DELETE CASCADE,
  CHECK (end_time > start_time),
  CHECK (ends_on IS NULL OR starts_on IS NULL OR ends_on >= starts_on)
);

CREATE INDEX course_staff_offering_active_idx
ON public.course_staff_assignments (course_offering_id, user_id)
WHERE status = 'active';
CREATE INDEX course_staff_user_active_idx
ON public.course_staff_assignments (user_id, course_offering_id)
WHERE status = 'active';
CREATE INDEX course_enrollments_user_status_idx
ON public.course_enrollments (user_id, status, created_at DESC);
CREATE INDEX course_enrollments_offering_status_idx
ON public.course_enrollments (course_offering_id, status);
CREATE INDEX course_join_codes_offering_active_idx
ON public.course_join_codes (course_offering_id, expires_at)
WHERE status = 'active';
CREATE INDEX course_materials_offering_status_idx
ON public.course_materials (course_offering_id, status, created_at DESC);
CREATE INDEX course_materials_asset_idx
ON public.course_materials (media_asset_id);
CREATE INDEX course_meetings_offering_day_idx
ON public.course_meetings (course_offering_id, day_of_week, start_time);

CREATE TRIGGER course_enrollments_updated_at
BEFORE UPDATE ON public.course_enrollments
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER course_materials_updated_at
BEFORE UPDATE ON public.course_materials
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER course_meetings_updated_at
BEFORE UPDATE ON public.course_meetings
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE OR REPLACE FUNCTION private.can_manage_course_offering(
  p_offering_id uuid,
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
    FROM public.course_offerings co
    JOIN public.programmes p ON p.id = co.programme_id
    WHERE co.id = p_offering_id
      AND (
        EXISTS (
          SELECT 1
          FROM public.course_staff_assignments csa
          WHERE csa.course_offering_id = co.id
            AND csa.user_id = p_user_id
            AND csa.status = 'active'
            AND csa.staff_role IN ('lecturer', 'teaching_assistant')
        )
        OR (
          p_user_id = auth.uid()
          AND public.has_academic_role(
            ARRAY['institution_admin', 'department_admin'],
            co.institution_id,
            p.faculty_id,
            p.department_id,
            co.programme_id,
            co.id
          )
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION private.can_access_course_offering(
  p_offering_id uuid,
  p_user_id uuid DEFAULT auth.uid()
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, private
AS $$
  SELECT p_user_id IS NOT NULL AND (
    private.can_manage_course_offering(p_offering_id, p_user_id)
    OR EXISTS (
      SELECT 1 FROM public.course_staff_assignments csa
      WHERE csa.course_offering_id = p_offering_id
        AND csa.user_id = p_user_id
        AND csa.status = 'active'
    )
    OR EXISTS (
      SELECT 1 FROM public.course_enrollments ce
      WHERE ce.course_offering_id = p_offering_id
        AND ce.user_id = p_user_id
        AND ce.status = 'enrolled'
    )
  );
$$;

ALTER TABLE public.course_staff_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_join_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_meetings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.course_staff_assignments FROM anon, authenticated;
REVOKE ALL ON public.course_enrollments FROM anon, authenticated;
REVOKE ALL ON public.course_join_codes FROM anon, authenticated;
REVOKE ALL ON public.course_materials FROM anon, authenticated;
REVOKE ALL ON public.course_meetings FROM anon, authenticated;
GRANT SELECT ON public.course_staff_assignments TO authenticated;
GRANT SELECT ON public.course_enrollments TO authenticated;
GRANT SELECT ON public.course_join_codes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_materials TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_meetings TO authenticated;

CREATE POLICY course_staff_read
ON public.course_staff_assignments FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR private.can_access_course_offering(course_offering_id)
);

CREATE POLICY course_enrollments_read
ON public.course_enrollments FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR private.can_manage_course_offering(course_offering_id)
);

CREATE POLICY course_join_codes_manager_read
ON public.course_join_codes FOR SELECT TO authenticated
USING (private.can_manage_course_offering(course_offering_id));

CREATE POLICY course_materials_read
ON public.course_materials FOR SELECT TO authenticated
USING (
  private.can_access_course_offering(course_offering_id)
  AND (status = 'published' OR private.can_manage_course_offering(course_offering_id))
);

CREATE POLICY course_materials_manager_write
ON public.course_materials FOR ALL TO authenticated
USING (private.can_manage_course_offering(course_offering_id))
WITH CHECK (
  private.can_manage_course_offering(course_offering_id)
  AND published_by = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.media_assets ma
    WHERE ma.id = media_asset_id
      AND ma.user_id = (SELECT auth.uid())
      AND ma.provider = 'supabase'
      AND ma.purpose IN ('academic', 'document')
      AND ma.status <> 'deleted'
  )
);

CREATE POLICY course_meetings_read
ON public.course_meetings FOR SELECT TO authenticated
USING (private.can_access_course_offering(course_offering_id));

CREATE POLICY course_meetings_manager_write
ON public.course_meetings FOR ALL TO authenticated
USING (private.can_manage_course_offering(course_offering_id))
WITH CHECK (
  private.can_manage_course_offering(course_offering_id)
  AND created_by = (SELECT auth.uid())
  AND EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = timezone)
);

DROP POLICY course_offerings_read ON public.course_offerings;
CREATE POLICY course_offerings_scoped_read
ON public.course_offerings FOR SELECT TO authenticated
USING (
  private.can_access_course_offering(id)
  OR (
    status IN ('open', 'active')
    AND EXISTS (
      SELECT 1
      FROM public.profile_affiliations pa
      WHERE pa.user_id = (SELECT auth.uid())
        AND pa.status = 'verified'
        AND pa.affiliation_type = 'student'
        AND pa.institution_id = course_offerings.institution_id
        AND pa.programme_id = course_offerings.programme_id
        AND pa.level_id = course_offerings.level_id
    )
  )
  OR EXISTS (
    SELECT 1
    FROM public.programmes p
    WHERE p.id = programme_id
      AND public.has_academic_role(
        ARRAY['institution_admin', 'faculty_admin', 'department_admin'],
        institution_id,
        p.faculty_id,
        p.department_id,
        programme_id,
        id
      )
  )
);

DROP POLICY academic_courses_read ON public.academic_courses;
CREATE POLICY academic_courses_scoped_read
ON public.academic_courses FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profile_affiliations pa
    WHERE pa.user_id = (SELECT auth.uid())
      AND pa.status = 'verified'
      AND pa.institution_id = academic_courses.institution_id
  )
  OR public.has_academic_role(
    ARRAY['institution_admin', 'faculty_admin', 'department_admin', 'lecturer'],
    institution_id,
    NULL,
    department_id
  )
);

CREATE OR REPLACE FUNCTION private.assert_student_matches_offering(
  p_offering_id uuid,
  p_user_id uuid
)
RETURNS public.course_offerings
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  offering public.course_offerings;
BEGIN
  SELECT * INTO offering
  FROM public.course_offerings
  WHERE id = p_offering_id
    AND status IN ('open', 'active');

  IF offering.id IS NULL THEN
    RAISE EXCEPTION 'Course offering is unavailable';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.profile_affiliations pa
    WHERE pa.user_id = p_user_id
      AND pa.status = 'verified'
      AND pa.affiliation_type = 'student'
      AND pa.institution_id = offering.institution_id
      AND pa.programme_id = offering.programme_id
      AND pa.level_id = offering.level_id
  ) THEN
    RAISE EXCEPTION 'Course offering is outside your verified academic scope';
  END IF;
  RETURN offering;
END;
$$;

CREATE OR REPLACE FUNCTION private.request_course_enrollment(p_offering_id uuid)
RETURNS public.course_enrollments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  offering public.course_offerings;
  result public.course_enrollments;
  next_status text;
  next_source text;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  offering := private.assert_student_matches_offering(p_offering_id, caller);
  IF offering.join_policy IN ('code', 'admin_only') THEN
    RAISE EXCEPTION 'This course requires a join code or administrator enrollment';
  END IF;
  IF offering.capacity IS NOT NULL AND (
    SELECT count(*) FROM public.course_enrollments
    WHERE course_offering_id = offering.id AND status = 'enrolled'
  ) >= offering.capacity THEN
    RAISE EXCEPTION 'Course offering is full';
  END IF;

  next_status := CASE offering.join_policy WHEN 'open' THEN 'enrolled' ELSE 'requested' END;
  next_source := CASE offering.join_policy WHEN 'open' THEN 'open' ELSE 'approval' END;

  INSERT INTO public.course_enrollments (
    institution_id, course_offering_id, user_id, status, enrollment_source,
    enrolled_at, reviewed_at
  )
  VALUES (
    offering.institution_id, offering.id, caller, next_status, next_source,
    CASE WHEN next_status = 'enrolled' THEN now() END,
    CASE WHEN next_status = 'enrolled' THEN now() END
  )
  ON CONFLICT (course_offering_id, user_id) DO UPDATE
  SET
    status = EXCLUDED.status,
    enrollment_source = EXCLUDED.enrollment_source,
    requested_at = now(),
    enrolled_at = EXCLUDED.enrolled_at,
    reviewed_by = NULL,
    reviewed_at = EXCLUDED.reviewed_at,
    ended_at = NULL
  WHERE course_enrollments.status IN ('rejected', 'withdrawn', 'removed')
  RETURNING * INTO result;

  IF result.id IS NULL THEN
    SELECT * INTO result FROM public.course_enrollments
    WHERE course_offering_id = offering.id AND user_id = caller;
  END IF;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION private.create_course_join_code(
  p_offering_id uuid,
  p_expires_at timestamptz,
  p_max_uses integer DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions
AS $$
DECLARE
  caller uuid := auth.uid();
  plain_code text;
  offering public.course_offerings;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT private.can_manage_course_offering(p_offering_id, caller) THEN
    RAISE EXCEPTION 'Not authorized to create join codes';
  END IF;
  IF p_expires_at <= now() OR p_expires_at > now() + interval '180 days' THEN
    RAISE EXCEPTION 'Join-code expiry must be within 180 days';
  END IF;
  IF p_max_uses IS NOT NULL AND p_max_uses <= 0 THEN
    RAISE EXCEPTION 'Maximum uses must be positive';
  END IF;

  SELECT * INTO offering FROM public.course_offerings WHERE id = p_offering_id;
  plain_code := upper(encode(gen_random_bytes(6), 'hex'));
  INSERT INTO public.course_join_codes (
    institution_id, course_offering_id, code_hash, code_hint,
    max_uses, expires_at, created_by
  ) VALUES (
    offering.institution_id, offering.id,
    encode(digest(plain_code, 'sha256'), 'hex'), right(plain_code, 4),
    p_max_uses, p_expires_at, caller
  );
  RETURN plain_code;
END;
$$;

CREATE OR REPLACE FUNCTION private.redeem_course_join_code(p_code text)
RETURNS public.course_enrollments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions
AS $$
DECLARE
  caller uuid := auth.uid();
  code_row public.course_join_codes;
  offering public.course_offerings;
  result public.course_enrollments;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF char_length(trim(p_code)) NOT BETWEEN 8 AND 32 THEN
    RAISE EXCEPTION 'Invalid join code';
  END IF;

  SELECT * INTO code_row
  FROM public.course_join_codes
  WHERE code_hash = encode(digest(upper(trim(p_code)), 'sha256'), 'hex')
  FOR UPDATE;

  IF code_row.id IS NULL
    OR code_row.status <> 'active'
    OR code_row.expires_at <= now()
    OR (code_row.max_uses IS NOT NULL AND code_row.use_count >= code_row.max_uses) THEN
    RAISE EXCEPTION 'Join code is invalid or expired';
  END IF;

  offering := private.assert_student_matches_offering(code_row.course_offering_id, caller);
  IF offering.capacity IS NOT NULL AND (
    SELECT count(*) FROM public.course_enrollments
    WHERE course_offering_id = offering.id AND status = 'enrolled'
  ) >= offering.capacity THEN
    RAISE EXCEPTION 'Course offering is full';
  END IF;

  INSERT INTO public.course_enrollments (
    institution_id, course_offering_id, user_id, status, enrollment_source,
    enrolled_at, reviewed_at
  )
  VALUES (
    offering.institution_id, offering.id, caller, 'enrolled', 'join_code',
    now(), now()
  )
  ON CONFLICT (course_offering_id, user_id) DO UPDATE
  SET
    status = 'enrolled',
    enrollment_source = 'join_code',
    enrolled_at = now(),
    reviewed_at = now(),
    reviewed_by = NULL,
    ended_at = NULL
  WHERE course_enrollments.status <> 'enrolled'
  RETURNING * INTO result;

  IF result.id IS NULL THEN
    SELECT * INTO result FROM public.course_enrollments
    WHERE course_offering_id = offering.id AND user_id = caller;
  ELSE
    UPDATE public.course_join_codes
    SET use_count = use_count + 1
    WHERE id = code_row.id;
  END IF;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION private.review_course_enrollment(
  p_enrollment_id uuid,
  p_decision text
)
RETURNS public.course_enrollments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  target public.course_enrollments;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_decision NOT IN ('enrolled', 'rejected') THEN
    RAISE EXCEPTION 'Decision must be enrolled or rejected';
  END IF;
  SELECT * INTO target FROM public.course_enrollments
  WHERE id = p_enrollment_id AND status = 'requested'
  FOR UPDATE;
  IF target.id IS NULL THEN RAISE EXCEPTION 'Pending enrollment not found'; END IF;
  IF NOT private.can_manage_course_offering(target.course_offering_id, caller) THEN
    RAISE EXCEPTION 'Not authorized to review enrollment';
  END IF;
  IF p_decision = 'enrolled' AND EXISTS (
    SELECT 1
    FROM public.course_offerings co
    WHERE co.id = target.course_offering_id
      AND co.capacity IS NOT NULL
      AND (
        SELECT count(*) FROM public.course_enrollments ce
        WHERE ce.course_offering_id = co.id AND ce.status = 'enrolled'
      ) >= co.capacity
  ) THEN
    RAISE EXCEPTION 'Course offering is full';
  END IF;
  UPDATE public.course_enrollments
  SET
    status = p_decision,
    reviewed_by = caller,
    reviewed_at = now(),
    enrolled_at = CASE WHEN p_decision = 'enrolled' THEN now() ELSE NULL END,
    ended_at = CASE WHEN p_decision = 'rejected' THEN now() ELSE NULL END
  WHERE id = target.id
  RETURNING * INTO target;
  RETURN target;
END;
$$;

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
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.request_course_enrollment(p_offering_id uuid)
RETURNS public.course_enrollments
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.request_course_enrollment(p_offering_id); $$;
CREATE OR REPLACE FUNCTION public.create_course_join_code(
  p_offering_id uuid, p_expires_at timestamptz, p_max_uses integer DEFAULT NULL
)
RETURNS text
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.create_course_join_code(p_offering_id, p_expires_at, p_max_uses); $$;
CREATE OR REPLACE FUNCTION public.redeem_course_join_code(p_code text)
RETURNS public.course_enrollments
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.redeem_course_join_code(p_code); $$;
CREATE OR REPLACE FUNCTION public.review_course_enrollment(p_enrollment_id uuid, p_decision text)
RETURNS public.course_enrollments
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.review_course_enrollment(p_enrollment_id, p_decision); $$;
CREATE OR REPLACE FUNCTION public.assign_course_staff(
  p_offering_id uuid, p_user_id uuid, p_staff_role text
)
RETURNS public.course_staff_assignments
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.assign_course_staff(p_offering_id, p_user_id, p_staff_role); $$;

REVOKE ALL ON FUNCTION private.can_manage_course_offering(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_access_course_offering(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.assert_student_matches_offering(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.request_course_enrollment(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.create_course_join_code(uuid, timestamptz, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.redeem_course_join_code(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.review_course_enrollment(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.assign_course_staff(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_manage_course_offering(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_access_course_offering(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.request_course_enrollment(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.create_course_join_code(uuid, timestamptz, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION private.redeem_course_join_code(text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.review_course_enrollment(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.assign_course_staff(uuid, uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.request_course_enrollment(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_course_join_code(uuid, timestamptz, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.redeem_course_join_code(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.review_course_enrollment(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.assign_course_staff(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_course_enrollment(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_course_join_code(uuid, timestamptz, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_course_join_code(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_course_enrollment(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_course_staff(uuid, uuid, text) TO authenticated;
