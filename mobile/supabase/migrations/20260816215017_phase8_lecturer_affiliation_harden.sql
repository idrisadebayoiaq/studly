-- Phase 8 follow-up: manage rights require still-verified affiliation;
-- suspending/ending affiliation ends matching course staff assignments.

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
            AND EXISTS (
              SELECT 1
              FROM public.profile_affiliations pa
              WHERE pa.user_id = p_user_id
                AND pa.institution_id = co.institution_id
                AND pa.status = 'verified'
                AND pa.affiliation_type IN ('lecturer', 'staff')
            )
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

CREATE OR REPLACE FUNCTION private.review_affiliation(
  p_affiliation_id uuid,
  p_decision text,
  p_review_notes text DEFAULT NULL
)
RETURNS public.profile_affiliations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  target public.profile_affiliations;
  target_role text;
BEGIN
  IF caller IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_decision NOT IN ('verified', 'rejected', 'suspended', 'ended') THEN
    RAISE EXCEPTION 'Invalid review decision';
  END IF;

  SELECT * INTO target
  FROM public.profile_affiliations
  WHERE id = p_affiliation_id
  FOR UPDATE;

  IF target.id IS NULL THEN
    RAISE EXCEPTION 'Affiliation not found';
  END IF;
  IF NOT public.has_academic_role(
    ARRAY['institution_admin'],
    target.institution_id
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.profile_affiliations
  SET
    status = p_decision,
    verification_metadata = verification_metadata || jsonb_build_object(
      'review_notes', NULLIF(trim(p_review_notes), ''),
      'reviewed_at', now()
    ),
    verified_by = caller,
    verified_at = CASE WHEN p_decision = 'verified' THEN now() ELSE verified_at END,
    valid_from = CASE
      WHEN p_decision = 'verified' THEN COALESCE(valid_from, current_date)
      ELSE valid_from
    END,
    valid_to = CASE
      WHEN p_decision = 'ended' THEN current_date
      ELSE valid_to
    END
  WHERE id = p_affiliation_id
  RETURNING * INTO target;

  target_role := CASE target.affiliation_type
    WHEN 'student' THEN 'student'
    WHEN 'lecturer' THEN 'lecturer'
    ELSE NULL
  END;

  IF target_role IS NOT NULL AND p_decision = 'verified' THEN
    UPDATE public.role_assignments
    SET
      status = 'active',
      granted_by = caller,
      granted_at = COALESCE(granted_at, now()),
      expires_at = NULL
    WHERE user_id = target.user_id
      AND institution_id = target.institution_id
      AND role = target_role
      AND faculty_id IS NULL
      AND department_id IS NULL
      AND programme_id IS NULL
      AND course_offering_id IS NULL
      AND status IN ('pending', 'active', 'suspended');

    IF NOT FOUND THEN
      INSERT INTO public.role_assignments (
        user_id,
        role,
        institution_id,
        status,
        granted_by,
        granted_at
      )
      VALUES (
        target.user_id,
        target_role,
        target.institution_id,
        'active',
        caller,
        now()
      );
    END IF;
  ELSIF target_role IS NOT NULL AND p_decision IN ('suspended', 'ended', 'rejected') THEN
    UPDATE public.role_assignments
    SET status = CASE
      WHEN p_decision = 'suspended' THEN 'suspended'
      ELSE 'revoked'
    END
    WHERE user_id = target.user_id
      AND institution_id = target.institution_id
      AND role = target_role
      AND status IN ('pending', 'active', 'suspended');
  END IF;

  -- End course staff when lecturer/staff affiliation is no longer verified.
  IF target.affiliation_type IN ('lecturer', 'staff')
    AND p_decision IN ('suspended', 'ended', 'rejected') THEN
    UPDATE public.course_staff_assignments
    SET status = 'ended', ended_at = now()
    WHERE user_id = target.user_id
      AND institution_id = target.institution_id
      AND status = 'active'
      AND staff_role IN ('lecturer', 'teaching_assistant');

    -- Staff affiliations also unlock teaching via lecturer role assignments.
    IF target.affiliation_type = 'staff' THEN
      UPDATE public.role_assignments
      SET status = CASE
        WHEN p_decision = 'suspended' THEN 'suspended'
        ELSE 'revoked'
      END
      WHERE user_id = target.user_id
        AND institution_id = target.institution_id
        AND role = 'lecturer'
        AND status IN ('pending', 'active', 'suspended');
    END IF;
  END IF;

  -- End course-rep staff when student affiliation is no longer verified.
  IF target.affiliation_type = 'student'
    AND p_decision IN ('suspended', 'ended', 'rejected') THEN
    UPDATE public.course_staff_assignments
    SET status = 'ended', ended_at = now()
    WHERE user_id = target.user_id
      AND institution_id = target.institution_id
      AND status = 'active'
      AND staff_role = 'course_representative';
  END IF;

  RETURN target;
END;
$$;
