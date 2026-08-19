-- Phase 4: hierarchy-scoped affiliations and transactional institution/admin APIs.

ALTER TABLE public.profile_affiliations
  ADD COLUMN faculty_id uuid,
  ADD COLUMN department_id uuid,
  ADD COLUMN programme_id uuid,
  ADD COLUMN level_id uuid,
  ADD COLUMN academic_session_id uuid,
  ADD COLUMN semester_id uuid;

ALTER TABLE public.profile_affiliations
  ADD CONSTRAINT profile_affiliations_faculty_scope_fkey
    FOREIGN KEY (faculty_id, institution_id)
    REFERENCES public.faculties(id, institution_id)
    ON DELETE SET NULL (faculty_id),
  ADD CONSTRAINT profile_affiliations_department_scope_fkey
    FOREIGN KEY (department_id, institution_id, faculty_id)
    REFERENCES public.departments(id, institution_id, faculty_id)
    ON DELETE SET NULL (department_id),
  ADD CONSTRAINT profile_affiliations_programme_scope_fkey
    FOREIGN KEY (programme_id, institution_id)
    REFERENCES public.programmes(id, institution_id)
    ON DELETE SET NULL (programme_id),
  ADD CONSTRAINT profile_affiliations_level_scope_fkey
    FOREIGN KEY (level_id, institution_id, programme_id)
    REFERENCES public.levels(id, institution_id, programme_id)
    ON DELETE SET NULL (level_id),
  ADD CONSTRAINT profile_affiliations_session_scope_fkey
    FOREIGN KEY (academic_session_id, institution_id)
    REFERENCES public.academic_sessions(id, institution_id)
    ON DELETE SET NULL (academic_session_id),
  ADD CONSTRAINT profile_affiliations_semester_scope_fkey
    FOREIGN KEY (semester_id, institution_id, academic_session_id)
    REFERENCES public.semesters(id, institution_id, academic_session_id)
    ON DELETE SET NULL (semester_id),
  ADD CONSTRAINT profile_affiliations_hierarchy_shape_check CHECK (
    (department_id IS NULL OR faculty_id IS NOT NULL)
    AND (level_id IS NULL OR programme_id IS NOT NULL)
    AND (semester_id IS NULL OR academic_session_id IS NOT NULL)
  );

CREATE INDEX profile_affiliations_hierarchy_idx
ON public.profile_affiliations (
  institution_id,
  faculty_id,
  department_id,
  programme_id,
  level_id
);

CREATE OR REPLACE FUNCTION private.submit_institution_request(
  p_name text,
  p_country_code text,
  p_city text DEFAULT NULL,
  p_domain text DEFAULT NULL,
  p_evidence_media_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  normalized text := lower(trim(p_name));
  country text := upper(trim(p_country_code));
  request_id uuid;
  existing_institution_id uuid;
BEGIN
  IF caller IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF char_length(trim(p_name)) NOT BETWEEN 2 AND 180 THEN
    RAISE EXCEPTION 'Institution name must be between 2 and 180 characters';
  END IF;
  IF country !~ '^[A-Z]{2}$' THEN
    RAISE EXCEPTION 'Country code must use two letters';
  END IF;
  IF p_evidence_media_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.media_assets
    WHERE id = p_evidence_media_id
      AND user_id = caller
      AND status <> 'deleted'
  ) THEN
    RAISE EXCEPTION 'Evidence file is unavailable';
  END IF;

  SELECT id INTO existing_institution_id
  FROM public.institutions
  WHERE normalized_name = normalized
    AND country_code = country
  LIMIT 1;

  INSERT INTO public.institution_requests (
    requester_id,
    proposed_name,
    country_code,
    city,
    domain,
    evidence_media_id,
    status,
    matched_institution_id
  )
  VALUES (
    caller,
    trim(p_name),
    country,
    NULLIF(trim(p_city), ''),
    NULLIF(lower(trim(p_domain)), ''),
    p_evidence_media_id,
    CASE WHEN existing_institution_id IS NULL THEN 'pending' ELSE 'duplicate' END,
    existing_institution_id
  )
  RETURNING id INTO request_id;

  RETURN request_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_institution_request(
  p_name text,
  p_country_code text,
  p_city text DEFAULT NULL,
  p_domain text DEFAULT NULL,
  p_evidence_media_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT private.submit_institution_request(
    p_name,
    p_country_code,
    p_city,
    p_domain,
    p_evidence_media_id
  );
$$;

CREATE OR REPLACE FUNCTION private.review_institution_request(
  p_request_id uuid,
  p_decision text,
  p_review_notes text DEFAULT NULL,
  p_grant_requester_admin boolean DEFAULT false
)
RETURNS public.institution_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  target public.institution_requests;
  institution_id uuid;
  final_status text;
BEGIN
  IF caller IS NULL OR NOT public.is_studly_super_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF p_decision NOT IN ('approved', 'rejected', 'duplicate') THEN
    RAISE EXCEPTION 'Invalid decision';
  END IF;

  SELECT * INTO target
  FROM public.institution_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF target.id IS NULL THEN
    RAISE EXCEPTION 'Institution request not found';
  END IF;
  IF target.status <> 'pending' THEN
    RAISE EXCEPTION 'Institution request has already been reviewed';
  END IF;

  final_status := p_decision;
  IF p_decision IN ('approved', 'duplicate') THEN
    SELECT id INTO institution_id
    FROM public.institutions
    WHERE normalized_name = lower(trim(target.proposed_name))
      AND country_code = target.country_code
    LIMIT 1;

    IF institution_id IS NULL AND p_decision = 'approved' THEN
      INSERT INTO public.institutions (
        name,
        normalized_name,
        country_code,
        city,
        domain,
        status,
        created_by,
        verified_by,
        verified_at
      )
      VALUES (
        trim(target.proposed_name),
        lower(trim(target.proposed_name)),
        target.country_code,
        NULLIF(trim(target.city), ''),
        NULLIF(lower(trim(target.domain)), ''),
        'active',
        target.requester_id,
        caller,
        now()
      )
      RETURNING id INTO institution_id;
    ELSIF institution_id IS NOT NULL THEN
      final_status := 'duplicate';
    ELSE
      RAISE EXCEPTION 'No matching institution exists';
    END IF;
  END IF;

  UPDATE public.institution_requests
  SET
    status = final_status,
    matched_institution_id = institution_id,
    review_notes = NULLIF(trim(p_review_notes), ''),
    reviewed_by = caller,
    reviewed_at = now()
  WHERE id = p_request_id
  RETURNING * INTO target;

  IF final_status = 'approved' AND p_grant_requester_admin THEN
    INSERT INTO public.role_assignments (
      user_id,
      role,
      institution_id,
      status,
      granted_by,
      granted_at
    )
    VALUES (
      target.requester_id,
      'institution_admin',
      institution_id,
      'active',
      caller,
      now()
    );
  END IF;

  RETURN target;
END;
$$;

CREATE OR REPLACE FUNCTION public.review_institution_request(
  p_request_id uuid,
  p_decision text,
  p_review_notes text DEFAULT NULL,
  p_grant_requester_admin boolean DEFAULT false
)
RETURNS public.institution_requests
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT private.review_institution_request(
    p_request_id,
    p_decision,
    p_review_notes,
    p_grant_requester_admin
  );
$$;

CREATE OR REPLACE FUNCTION private.grant_scoped_admin_role(
  p_user_id uuid,
  p_role text,
  p_institution_id uuid,
  p_faculty_id uuid DEFAULT NULL,
  p_department_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  assignment_id uuid;
BEGIN
  IF caller IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_role NOT IN ('institution_admin', 'faculty_admin', 'department_admin') THEN
    RAISE EXCEPTION 'Invalid administrative role';
  END IF;
  IF p_role = 'institution_admin' AND NOT public.is_studly_super_admin() THEN
    RAISE EXCEPTION 'Only a Studly super administrator can grant institution administrator';
  END IF;
  IF p_role = 'faculty_admin' AND NOT public.has_academic_role(
    ARRAY['institution_admin'],
    p_institution_id
  ) THEN
    RAISE EXCEPTION 'Not authorized for this institution';
  END IF;
  IF p_role = 'department_admin' AND NOT public.has_academic_role(
    ARRAY['institution_admin', 'faculty_admin'],
    p_institution_id,
    p_faculty_id
  ) THEN
    RAISE EXCEPTION 'Not authorized for this faculty';
  END IF;
  IF p_role = 'faculty_admin' AND (
    p_faculty_id IS NULL
    OR p_department_id IS NOT NULL
    OR NOT EXISTS (
      SELECT 1 FROM public.faculties
      WHERE id = p_faculty_id AND institution_id = p_institution_id
    )
  ) THEN
    RAISE EXCEPTION 'Invalid faculty scope';
  END IF;
  IF p_role = 'department_admin' AND (
    p_faculty_id IS NULL
    OR p_department_id IS NULL
    OR NOT EXISTS (
      SELECT 1 FROM public.departments
      WHERE id = p_department_id
        AND institution_id = p_institution_id
        AND faculty_id = p_faculty_id
    )
  ) THEN
    RAISE EXCEPTION 'Invalid department scope';
  END IF;
  IF p_role = 'institution_admin' AND (
    p_faculty_id IS NOT NULL OR p_department_id IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Institution administrator cannot have a narrower scope';
  END IF;

  SELECT id INTO assignment_id
  FROM public.role_assignments
  WHERE user_id = p_user_id
    AND role = p_role
    AND institution_id = p_institution_id
    AND faculty_id IS NOT DISTINCT FROM p_faculty_id
    AND department_id IS NOT DISTINCT FROM p_department_id
    AND status IN ('pending', 'active', 'suspended')
  LIMIT 1;

  IF assignment_id IS NOT NULL THEN
    UPDATE public.role_assignments
    SET status = 'active', granted_by = caller, granted_at = now(), expires_at = NULL
    WHERE id = assignment_id;
    RETURN assignment_id;
  END IF;

  INSERT INTO public.role_assignments (
    user_id,
    role,
    institution_id,
    faculty_id,
    department_id,
    status,
    granted_by,
    granted_at
  )
  VALUES (
    p_user_id,
    p_role,
    p_institution_id,
    p_faculty_id,
    p_department_id,
    'active',
    caller,
    now()
  )
  RETURNING id INTO assignment_id;

  RETURN assignment_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.grant_scoped_admin_role(
  p_user_id uuid,
  p_role text,
  p_institution_id uuid,
  p_faculty_id uuid DEFAULT NULL,
  p_department_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT private.grant_scoped_admin_role(
    p_user_id,
    p_role,
    p_institution_id,
    p_faculty_id,
    p_department_id
  );
$$;

DROP POLICY role_assignments_scoped_insert ON public.role_assignments;
CREATE POLICY role_assignments_scoped_insert
ON public.role_assignments FOR INSERT TO authenticated
WITH CHECK (
  role IN ('faculty_admin', 'department_admin', 'course_representative')
  AND granted_by = auth.uid()
  AND public.has_academic_role(
    ARRAY['institution_admin', 'faculty_admin', 'department_admin'],
    institution_id,
    faculty_id,
    department_id,
    programme_id,
    course_offering_id
  )
);

REVOKE ALL ON FUNCTION private.submit_institution_request(text, text, text, text, uuid)
FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.review_institution_request(uuid, text, text, boolean)
FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.grant_scoped_admin_role(uuid, text, uuid, uuid, uuid)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.submit_institution_request(text, text, text, text, uuid)
TO authenticated;
GRANT EXECUTE ON FUNCTION private.review_institution_request(uuid, text, text, boolean)
TO authenticated;
GRANT EXECUTE ON FUNCTION private.grant_scoped_admin_role(uuid, text, uuid, uuid, uuid)
TO authenticated;

REVOKE ALL ON FUNCTION public.submit_institution_request(text, text, text, text, uuid)
FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.review_institution_request(uuid, text, text, boolean)
FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.grant_scoped_admin_role(uuid, text, uuid, uuid, uuid)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_institution_request(text, text, text, text, uuid)
TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_institution_request(uuid, text, text, boolean)
TO authenticated;
GRANT EXECUTE ON FUNCTION public.grant_scoped_admin_role(uuid, text, uuid, uuid, uuid)
TO authenticated;
