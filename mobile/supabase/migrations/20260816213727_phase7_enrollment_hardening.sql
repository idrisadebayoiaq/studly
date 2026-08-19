-- Phase 7 hardening: join-policy gates, capacity locks, lifecycle RPCs, private EXECUTE revoke.

DROP POLICY course_offerings_admin_write ON public.course_offerings;
CREATE POLICY course_offerings_admin_write
ON public.course_offerings FOR ALL TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.programmes p
    WHERE p.id = programme_id
      AND public.has_academic_role(
        ARRAY['institution_admin', 'department_admin'],
        institution_id,
        p.faculty_id,
        p.department_id,
        programme_id,
        course_offerings.id
      )
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.programmes p
    WHERE p.id = programme_id
      AND public.has_academic_role(
        ARRAY['institution_admin', 'department_admin'],
        institution_id,
        p.faculty_id,
        p.department_id,
        programme_id,
        course_offerings.id
      )
  )
);

CREATE OR REPLACE FUNCTION private.lock_course_offering(p_offering_id uuid)
RETURNS public.course_offerings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  offering public.course_offerings;
BEGIN
  SELECT * INTO offering
  FROM public.course_offerings
  WHERE id = p_offering_id
  FOR UPDATE;
  IF offering.id IS NULL THEN
    RAISE EXCEPTION 'Course offering not found';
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
  PERFORM private.lock_course_offering(offering.id);
  SELECT * INTO offering FROM public.course_offerings WHERE id = offering.id;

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
  offering := private.lock_course_offering(p_offering_id);
  IF offering.join_policy <> 'code' THEN
    RAISE EXCEPTION 'Join codes are only valid for code-based offerings';
  END IF;
  IF offering.status NOT IN ('open', 'active') THEN
    RAISE EXCEPTION 'Course offering is unavailable';
  END IF;
  IF p_expires_at <= now() OR p_expires_at > now() + interval '180 days' THEN
    RAISE EXCEPTION 'Join-code expiry must be within 180 days';
  END IF;
  IF p_max_uses IS NOT NULL AND p_max_uses <= 0 THEN
    RAISE EXCEPTION 'Maximum uses must be positive';
  END IF;

  plain_code := upper(encode(extensions.gen_random_bytes(6), 'hex'));
  INSERT INTO public.course_join_codes (
    institution_id, course_offering_id, code_hash, code_hint,
    max_uses, expires_at, created_by
  ) VALUES (
    offering.institution_id, offering.id,
    encode(extensions.digest(plain_code, 'sha256'), 'hex'), right(plain_code, 4),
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
  WHERE code_hash = encode(extensions.digest(upper(trim(p_code)), 'sha256'), 'hex')
  FOR UPDATE;

  IF code_row.id IS NULL
    OR code_row.status <> 'active'
    OR code_row.expires_at <= now()
    OR (code_row.max_uses IS NOT NULL AND code_row.use_count >= code_row.max_uses) THEN
    RAISE EXCEPTION 'Join code is invalid or expired';
  END IF;

  offering := private.assert_student_matches_offering(code_row.course_offering_id, caller);
  PERFORM private.lock_course_offering(offering.id);
  SELECT * INTO offering FROM public.course_offerings WHERE id = offering.id;
  IF offering.join_policy <> 'code' THEN
    RAISE EXCEPTION 'Join codes are only valid for code-based offerings';
  END IF;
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
    SET
      use_count = use_count + 1,
      status = CASE
        WHEN max_uses IS NOT NULL AND use_count + 1 >= max_uses THEN 'expired'
        ELSE status
      END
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
  offering public.course_offerings;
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

  offering := private.lock_course_offering(target.course_offering_id);
  IF p_decision = 'enrolled' AND offering.capacity IS NOT NULL AND (
    SELECT count(*) FROM public.course_enrollments
    WHERE course_offering_id = offering.id AND status = 'enrolled'
  ) >= offering.capacity THEN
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

CREATE OR REPLACE FUNCTION private.withdraw_course_enrollment(p_enrollment_id uuid)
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
  SELECT * INTO target
  FROM public.course_enrollments
  WHERE id = p_enrollment_id
    AND user_id = caller
    AND status IN ('requested', 'enrolled')
  FOR UPDATE;
  IF target.id IS NULL THEN
    RAISE EXCEPTION 'Enrollment not found';
  END IF;
  UPDATE public.course_enrollments
  SET status = 'withdrawn', ended_at = now()
  WHERE id = target.id
  RETURNING * INTO target;
  RETURN target;
END;
$$;

CREATE OR REPLACE FUNCTION private.revoke_course_join_code(p_code_id uuid)
RETURNS public.course_join_codes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  target public.course_join_codes;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO target FROM public.course_join_codes WHERE id = p_code_id FOR UPDATE;
  IF target.id IS NULL THEN RAISE EXCEPTION 'Join code not found'; END IF;
  IF NOT private.can_manage_course_offering(target.course_offering_id, caller) THEN
    RAISE EXCEPTION 'Not authorized to revoke join codes';
  END IF;
  UPDATE public.course_join_codes
  SET status = 'revoked', revoked_at = now()
  WHERE id = target.id
  RETURNING * INTO target;
  RETURN target;
END;
$$;

CREATE OR REPLACE FUNCTION private.end_course_staff_assignment(p_assignment_id uuid)
RETURNS public.course_staff_assignments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  target public.course_staff_assignments;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO target
  FROM public.course_staff_assignments
  WHERE id = p_assignment_id AND status = 'active'
  FOR UPDATE;
  IF target.id IS NULL THEN RAISE EXCEPTION 'Staff assignment not found'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.course_offerings co
    JOIN public.programmes p ON p.id = co.programme_id
    WHERE co.id = target.course_offering_id
      AND public.has_academic_role(
        ARRAY['institution_admin', 'department_admin'],
        co.institution_id, p.faculty_id, p.department_id,
        co.programme_id, co.id
      )
  ) THEN
    RAISE EXCEPTION 'Not authorized to end course staff assignments';
  END IF;
  UPDATE public.course_staff_assignments
  SET status = 'ended', ended_at = now()
  WHERE id = target.id
  RETURNING * INTO target;
  RETURN target;
END;
$$;

CREATE OR REPLACE FUNCTION private.admin_enroll_student(
  p_offering_id uuid,
  p_user_id uuid
)
RETURNS public.course_enrollments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  offering public.course_offerings;
  result public.course_enrollments;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  offering := private.lock_course_offering(p_offering_id);
  IF NOT EXISTS (
    SELECT 1 FROM public.programmes p
    WHERE p.id = offering.programme_id
      AND public.has_academic_role(
        ARRAY['institution_admin', 'department_admin'],
        offering.institution_id, p.faculty_id, p.department_id,
        offering.programme_id, offering.id
      )
  ) AND NOT private.can_manage_course_offering(offering.id, caller) THEN
    RAISE EXCEPTION 'Not authorized to enroll students';
  END IF;
  IF offering.status NOT IN ('open', 'active') THEN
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
    RAISE EXCEPTION 'Student lacks a matching verified affiliation';
  END IF;
  IF offering.capacity IS NOT NULL AND (
    SELECT count(*) FROM public.course_enrollments
    WHERE course_offering_id = offering.id AND status = 'enrolled'
  ) >= offering.capacity THEN
    RAISE EXCEPTION 'Course offering is full';
  END IF;

  INSERT INTO public.course_enrollments (
    institution_id, course_offering_id, user_id, status, enrollment_source,
    enrolled_at, reviewed_by, reviewed_at
  )
  VALUES (
    offering.institution_id, offering.id, p_user_id, 'enrolled', 'admin',
    now(), caller, now()
  )
  ON CONFLICT (course_offering_id, user_id) DO UPDATE
  SET
    status = 'enrolled',
    enrollment_source = 'admin',
    enrolled_at = now(),
    reviewed_by = caller,
    reviewed_at = now(),
    ended_at = NULL
  WHERE course_enrollments.status <> 'enrolled'
  RETURNING * INTO result;

  IF result.id IS NULL THEN
    SELECT * INTO result FROM public.course_enrollments
    WHERE course_offering_id = offering.id AND user_id = p_user_id;
  END IF;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.withdraw_course_enrollment(p_enrollment_id uuid)
RETURNS public.course_enrollments
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.withdraw_course_enrollment(p_enrollment_id); $$;

CREATE OR REPLACE FUNCTION public.revoke_course_join_code(p_code_id uuid)
RETURNS public.course_join_codes
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.revoke_course_join_code(p_code_id); $$;

CREATE OR REPLACE FUNCTION public.end_course_staff_assignment(p_assignment_id uuid)
RETURNS public.course_staff_assignments
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.end_course_staff_assignment(p_assignment_id); $$;

CREATE OR REPLACE FUNCTION public.admin_enroll_student(p_offering_id uuid, p_user_id uuid)
RETURNS public.course_enrollments
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.admin_enroll_student(p_offering_id, p_user_id); $$;

-- RLS policies call these helpers; keep EXECUTE for authenticated.
GRANT EXECUTE ON FUNCTION private.can_manage_course_offering(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_access_course_offering(uuid, uuid) TO authenticated;

-- Mutation helpers stay private; clients use public SECURITY INVOKER wrappers only.
REVOKE ALL ON FUNCTION private.lock_course_offering(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.assert_student_matches_offering(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.request_course_enrollment(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.create_course_join_code(uuid, timestamptz, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.redeem_course_join_code(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.review_course_enrollment(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.assign_course_staff(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.withdraw_course_enrollment(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.revoke_course_join_code(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.end_course_staff_assignment(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.admin_enroll_student(uuid, uuid) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.withdraw_course_enrollment(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.revoke_course_join_code(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.end_course_staff_assignment(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_enroll_student(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.withdraw_course_enrollment(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_course_join_code(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.end_course_staff_assignment(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_enroll_student(uuid, uuid) TO authenticated;
