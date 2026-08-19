-- Phase 3: transactional affiliation requests/reviews and verified role grants.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.request_affiliation(
  p_institution_id uuid,
  p_affiliation_type text,
  p_institution_identifier text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  affiliation_id uuid;
BEGIN
  IF caller IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_affiliation_type NOT IN ('student', 'lecturer', 'staff') THEN
    RAISE EXCEPTION 'Invalid affiliation type';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM public.institutions
    WHERE id = p_institution_id
      AND status = 'active'
  ) THEN
    RAISE EXCEPTION 'Institution is not available';
  END IF;

  SELECT id INTO affiliation_id
  FROM public.profile_affiliations
  WHERE user_id = caller
    AND institution_id = p_institution_id
    AND affiliation_type = p_affiliation_type
    AND status IN ('pending', 'verified', 'suspended')
  LIMIT 1;

  IF affiliation_id IS NOT NULL THEN
    RETURN affiliation_id;
  END IF;

  INSERT INTO public.profile_affiliations (
    user_id,
    institution_id,
    affiliation_type,
    institution_identifier,
    status
  )
  VALUES (
    caller,
    p_institution_id,
    p_affiliation_type,
    NULLIF(trim(p_institution_identifier), ''),
    'pending'
  )
  RETURNING id INTO affiliation_id;

  RETURN affiliation_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.request_affiliation(
  p_institution_id uuid,
  p_affiliation_type text,
  p_institution_identifier text DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT private.request_affiliation(
    p_institution_id,
    p_affiliation_type,
    p_institution_identifier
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

  RETURN target;
END;
$$;

CREATE OR REPLACE FUNCTION public.review_affiliation(
  p_affiliation_id uuid,
  p_decision text,
  p_review_notes text DEFAULT NULL
)
RETURNS public.profile_affiliations
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT private.review_affiliation(
    p_affiliation_id,
    p_decision,
    p_review_notes
  );
$$;

REVOKE ALL ON FUNCTION private.request_affiliation(uuid, text, text)
FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.review_affiliation(uuid, text, text)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.request_affiliation(uuid, text, text)
TO authenticated;
GRANT EXECUTE ON FUNCTION private.review_affiliation(uuid, text, text)
TO authenticated;

REVOKE ALL ON FUNCTION public.request_affiliation(uuid, text, text)
FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.review_affiliation(uuid, text, text)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_affiliation(uuid, text, text)
TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_affiliation(uuid, text, text)
TO authenticated;
