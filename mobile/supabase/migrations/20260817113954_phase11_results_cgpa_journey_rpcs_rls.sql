-- ─── Pure grading and authorization helpers ─────────────────────────────────

CREATE OR REPLACE FUNCTION public.lookup_grade(
  p_grading_scale_id uuid,
  p_score numeric
)
RETURNS TABLE (letter_grade text, grade_points numeric)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT b.letter_grade, b.grade_points
  FROM public.grading_scale_bands b
  JOIN public.grading_scales s ON s.id = b.grading_scale_id
  WHERE b.grading_scale_id = p_grading_scale_id
    AND s.status = 'active'
    AND p_score BETWEEN b.min_score AND b.max_score
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.weighted_gpa(p_items jsonb)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
STRICT
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT CASE
    WHEN sum(i.credit_units) > 0
      THEN round(sum(i.credit_units * i.grade_points) / sum(i.credit_units), 2)
    ELSE NULL
  END
  FROM jsonb_to_recordset(p_items)
    AS i(credit_units numeric, grade_points numeric);
$$;

CREATE OR REPLACE FUNCTION private.can_administer_result_scope(
  p_institution_id uuid,
  p_programme_id uuid,
  p_actor_id uuid DEFAULT auth.uid()
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, private
AS $$
  SELECT p_actor_id IS NOT NULL
    AND p_actor_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.programmes p
      WHERE p.id = p_programme_id
        AND p.institution_id = p_institution_id
        AND public.has_academic_role(
          ARRAY['institution_admin', 'department_admin'],
          p.institution_id, p.faculty_id, p.department_id, p.id
        )
    )
    AND EXISTS (
      SELECT 1
      FROM public.profile_affiliations pa
      WHERE pa.user_id = p_actor_id
        AND pa.institution_id = p_institution_id
        AND pa.affiliation_type IN ('staff', 'lecturer')
        AND pa.status = 'verified'
    );
$$;

CREATE OR REPLACE FUNCTION private.assert_result_scope(
  p_user_id uuid,
  p_institution_id uuid,
  p_programme_id uuid,
  p_academic_session_id uuid,
  p_semester_id uuid,
  p_level_id uuid
)
RETURNS void
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, private
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.programmes p
    JOIN public.levels l
      ON l.id = p_level_id
     AND l.institution_id = p.institution_id
     AND l.programme_id = p.id
    JOIN public.academic_sessions s
      ON s.id = p_academic_session_id
     AND s.institution_id = p.institution_id
    JOIN public.semesters sem
      ON sem.id = p_semester_id
     AND sem.institution_id = s.institution_id
     AND sem.academic_session_id = s.id
    WHERE p.id = p_programme_id
      AND p.institution_id = p_institution_id
  ) THEN
    RAISE EXCEPTION 'Invalid institution/programme/session/semester/level scope';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.profile_affiliations pa
    WHERE pa.user_id = p_user_id
      AND pa.institution_id = p_institution_id
      AND pa.programme_id = p_programme_id
      AND pa.academic_session_id = p_academic_session_id
      AND pa.semester_id = p_semester_id
      AND pa.level_id = p_level_id
      AND pa.affiliation_type = 'student'
      AND pa.status = 'verified'
  ) THEN
    RAISE EXCEPTION 'Student lacks a verified affiliation for the exact academic scope';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION private.replace_result_items(
  p_result_set_id uuid,
  p_items jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  v_set public.result_sets;
  v_item jsonb;
  v_offering public.course_offerings;
  v_course public.academic_courses;
  v_grade record;
  v_offering_id uuid;
  v_code text;
  v_title text;
  v_credits numeric;
  v_score numeric;
BEGIN
  SELECT * INTO v_set FROM public.result_sets WHERE id = p_result_set_id;
  IF v_set.id IS NULL THEN RAISE EXCEPTION 'Result set not found'; END IF;
  IF jsonb_typeof(p_items) <> 'array'
    OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Items must contain 1 to 100 records';
  END IF;

  DELETE FROM public.result_items WHERE result_set_id = v_set.id;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    v_score := (v_item->>'score')::numeric;
    v_offering_id := NULLIF(v_item->>'course_offering_id', '')::uuid;

    IF v_offering_id IS NOT NULL THEN
      SELECT * INTO v_offering
      FROM public.course_offerings
      WHERE id = v_offering_id
        AND institution_id = v_set.institution_id
        AND programme_id = v_set.programme_id
        AND academic_session_id = v_set.academic_session_id
        AND semester_id = v_set.semester_id
        AND level_id = v_set.level_id;
      IF v_offering.id IS NULL THEN
        RAISE EXCEPTION 'Linked course offering is outside the result scope';
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM public.course_enrollments ce
        WHERE ce.course_offering_id = v_offering.id
          AND ce.user_id = v_set.user_id
          AND ce.status = 'enrolled'
      ) THEN
        RAISE EXCEPTION 'Target student is not enrolled in the linked course';
      END IF;
      SELECT * INTO v_course
      FROM public.academic_courses WHERE id = v_offering.course_id;
      v_code := v_course.code;
      v_title := v_course.title;
      v_credits := v_course.credit_units;
    ELSE
      IF v_set.source_type <> 'student_entered' THEN
        RAISE EXCEPTION 'Verified result items must link an enrolled course offering';
      END IF;
      v_code := NULLIF(trim(v_item->>'course_code'), '');
      v_title := NULLIF(trim(v_item->>'course_title'), '');
      v_credits := (v_item->>'credit_units')::numeric;
    END IF;

    IF v_code IS NULL OR v_title IS NULL OR v_credits IS NULL OR v_credits <= 0 THEN
      RAISE EXCEPTION 'Standalone items require code, title, and positive credit units';
    END IF;
    SELECT * INTO v_grade
    FROM public.lookup_grade(v_set.grading_scale_id, v_score);
    IF v_grade.letter_grade IS NULL THEN
      RAISE EXCEPTION 'Score is outside the active grading scale';
    END IF;

    INSERT INTO public.result_items (
      result_set_id, institution_id, source_type, verification_status,
      course_offering_id, course_code, course_title, credit_units,
      score, letter_grade, grade_points
    ) VALUES (
      v_set.id, v_set.institution_id, v_set.source_type,
      v_set.verification_status, v_offering_id, trim(v_code), trim(v_title),
      v_credits, v_score, v_grade.letter_grade, v_grade.grade_points
    );
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION private.create_result_set(
  p_target_user_id uuid,
  p_institution_id uuid,
  p_programme_id uuid,
  p_academic_session_id uuid,
  p_semester_id uuid,
  p_level_id uuid,
  p_grading_scale_id uuid,
  p_title text,
  p_items jsonb,
  p_source_type text
)
RETURNS public.result_sets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_result public.result_sets;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_target_user_id IS NULL OR char_length(trim(p_title)) NOT BETWEEN 1 AND 160 THEN
    RAISE EXCEPTION 'Target student and valid title are required';
  END IF;
  IF p_source_type = 'student_entered' AND p_target_user_id <> v_caller THEN
    RAISE EXCEPTION 'Students may create only their own result sets';
  ELSIF p_source_type = 'institution_verified'
    AND NOT private.can_administer_result_scope(
      p_institution_id, p_programme_id, v_caller
    ) THEN
    RAISE EXCEPTION 'Not authorized to publish verified results';
  ELSIF p_source_type NOT IN ('student_entered', 'institution_verified') THEN
    RAISE EXCEPTION 'Invalid result source';
  END IF;

  PERFORM private.assert_result_scope(
    p_target_user_id, p_institution_id, p_programme_id,
    p_academic_session_id, p_semester_id, p_level_id
  );
  IF NOT EXISTS (
    SELECT 1 FROM public.grading_scales s
    WHERE s.id = p_grading_scale_id
      AND s.status = 'active'
      AND (s.institution_id IS NULL OR s.institution_id = p_institution_id)
  ) THEN
    RAISE EXCEPTION 'Grading scale is unavailable for this institution';
  END IF;

  INSERT INTO public.result_sets (
    user_id, institution_id, programme_id, academic_session_id, semester_id,
    level_id, grading_scale_id, title, source_type, verification_status,
    verified_by, verified_at, created_by
  ) VALUES (
    p_target_user_id, p_institution_id, p_programme_id,
    p_academic_session_id, p_semester_id, p_level_id, p_grading_scale_id,
    trim(p_title), p_source_type,
    CASE WHEN p_source_type = 'institution_verified' THEN 'verified' ELSE 'unverified' END,
    CASE WHEN p_source_type = 'institution_verified' THEN v_caller END,
    CASE WHEN p_source_type = 'institution_verified' THEN now() END,
    v_caller
  ) RETURNING * INTO v_result;
  PERFORM private.replace_result_items(v_result.id, p_items);
  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION private.update_student_result_set(
  p_result_set_id uuid,
  p_title text,
  p_items jsonb
)
RETURNS public.result_sets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE v_result public.result_sets;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF char_length(trim(p_title)) NOT BETWEEN 1 AND 160 THEN
    RAISE EXCEPTION 'Invalid title';
  END IF;
  UPDATE public.result_sets
  SET title = trim(p_title)
  WHERE id = p_result_set_id
    AND user_id = auth.uid()
    AND source_type = 'student_entered'
    AND verification_status = 'unverified'
  RETURNING * INTO v_result;
  IF v_result.id IS NULL THEN RAISE EXCEPTION 'Editable result set not found'; END IF;
  PERFORM private.replace_result_items(v_result.id, p_items);
  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION private.delete_student_result_set(p_result_set_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  DELETE FROM public.result_sets
  WHERE id = p_result_set_id
    AND user_id = auth.uid()
    AND source_type = 'student_entered'
    AND verification_status = 'unverified';
  IF NOT FOUND THEN RAISE EXCEPTION 'Editable result set not found'; END IF;
END;
$$;

CREATE OR REPLACE FUNCTION private.write_progression(
  p_target_user_id uuid, p_institution_id uuid, p_programme_id uuid,
  p_academic_session_id uuid, p_semester_id uuid, p_level_id uuid,
  p_progression_status text, p_started_on date, p_completed_on date,
  p_notes text, p_source_type text
)
RETURNS public.academic_progressions
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, private
AS $$
DECLARE v_caller uuid := auth.uid(); v_result public.academic_progressions;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_progression_status NOT IN ('in_progress','completed','repeated','withdrawn') THEN
    RAISE EXCEPTION 'Invalid progression status';
  END IF;
  IF p_source_type = 'student_entered' AND p_target_user_id <> v_caller THEN
    RAISE EXCEPTION 'Students may create only their own progression';
  ELSIF p_source_type = 'institution_verified'
    AND NOT private.can_administer_result_scope(p_institution_id, p_programme_id, v_caller) THEN
    RAISE EXCEPTION 'Not authorized to publish verified progression';
  ELSIF p_source_type NOT IN ('student_entered','institution_verified') THEN
    RAISE EXCEPTION 'Invalid progression source';
  END IF;
  PERFORM private.assert_result_scope(
    p_target_user_id, p_institution_id, p_programme_id,
    p_academic_session_id, p_semester_id, p_level_id
  );
  INSERT INTO public.academic_progressions (
    user_id, institution_id, programme_id, academic_session_id, semester_id,
    level_id, progression_status, started_on, completed_on, notes, source_type,
    verification_status, verified_by, verified_at, created_by
  ) VALUES (
    p_target_user_id, p_institution_id, p_programme_id, p_academic_session_id,
    p_semester_id, p_level_id, p_progression_status, p_started_on, p_completed_on,
    CASE WHEN p_notes IS NULL THEN NULL ELSE NULLIF(trim(p_notes), '') END,
    p_source_type,
    CASE WHEN p_source_type = 'institution_verified' THEN 'verified' ELSE 'unverified' END,
    CASE WHEN p_source_type = 'institution_verified' THEN v_caller END,
    CASE WHEN p_source_type = 'institution_verified' THEN now() END,
    v_caller
  ) RETURNING * INTO v_result;
  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION private.update_student_progression(
  p_progression_id uuid, p_progression_status text, p_started_on date,
  p_completed_on date, p_notes text
)
RETURNS public.academic_progressions
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, private
AS $$
DECLARE v_result public.academic_progressions;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_progression_status NOT IN ('in_progress','completed','repeated','withdrawn') THEN
    RAISE EXCEPTION 'Invalid progression status';
  END IF;
  UPDATE public.academic_progressions SET
    progression_status = p_progression_status, started_on = p_started_on,
    completed_on = p_completed_on,
    notes = CASE WHEN p_notes IS NULL THEN NULL ELSE NULLIF(trim(p_notes), '') END
  WHERE id = p_progression_id AND user_id = auth.uid()
    AND source_type = 'student_entered' AND verification_status = 'unverified'
  RETURNING * INTO v_result;
  IF v_result.id IS NULL THEN RAISE EXCEPTION 'Editable progression not found'; END IF;
  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION private.delete_student_progression(p_progression_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, private
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  DELETE FROM public.academic_progressions
  WHERE id = p_progression_id AND user_id = auth.uid()
    AND source_type = 'student_entered' AND verification_status = 'unverified';
  IF NOT FOUND THEN RAISE EXCEPTION 'Editable progression not found'; END IF;
END;
$$;

CREATE OR REPLACE FUNCTION private.write_milestone(
  p_target_user_id uuid, p_institution_id uuid, p_programme_id uuid,
  p_academic_session_id uuid, p_semester_id uuid, p_level_id uuid,
  p_milestone_type text, p_title text, p_description text,
  p_achieved_on date, p_source_type text
)
RETURNS public.academic_milestones
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, private
AS $$
DECLARE v_caller uuid := auth.uid(); v_result public.academic_milestones;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_milestone_type NOT IN ('admission','level_completed','graduation','award','honour','other')
    OR char_length(trim(p_title)) NOT BETWEEN 1 AND 160 OR p_achieved_on IS NULL THEN
    RAISE EXCEPTION 'Invalid milestone';
  END IF;
  IF p_source_type = 'student_entered' AND p_target_user_id <> v_caller THEN
    RAISE EXCEPTION 'Students may create only their own milestone';
  ELSIF p_source_type = 'institution_verified'
    AND NOT private.can_administer_result_scope(p_institution_id, p_programme_id, v_caller) THEN
    RAISE EXCEPTION 'Not authorized to publish verified milestone';
  ELSIF p_source_type NOT IN ('student_entered','institution_verified') THEN
    RAISE EXCEPTION 'Invalid milestone source';
  END IF;
  PERFORM private.assert_result_scope(
    p_target_user_id, p_institution_id, p_programme_id,
    p_academic_session_id, p_semester_id, p_level_id
  );
  INSERT INTO public.academic_milestones (
    user_id, institution_id, programme_id, academic_session_id, semester_id,
    level_id, milestone_type, title, description, achieved_on, source_type,
    verification_status, verified_by, verified_at, created_by
  ) VALUES (
    p_target_user_id, p_institution_id, p_programme_id, p_academic_session_id,
    p_semester_id, p_level_id, p_milestone_type, trim(p_title),
    CASE WHEN p_description IS NULL THEN NULL ELSE NULLIF(trim(p_description), '') END,
    p_achieved_on, p_source_type,
    CASE WHEN p_source_type = 'institution_verified' THEN 'verified' ELSE 'unverified' END,
    CASE WHEN p_source_type = 'institution_verified' THEN v_caller END,
    CASE WHEN p_source_type = 'institution_verified' THEN now() END,
    v_caller
  ) RETURNING * INTO v_result;
  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION private.update_student_milestone(
  p_milestone_id uuid, p_milestone_type text, p_title text,
  p_description text, p_achieved_on date
)
RETURNS public.academic_milestones
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, private
AS $$
DECLARE v_result public.academic_milestones;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_milestone_type NOT IN ('admission','level_completed','graduation','award','honour','other')
    OR char_length(trim(p_title)) NOT BETWEEN 1 AND 160 OR p_achieved_on IS NULL THEN
    RAISE EXCEPTION 'Invalid milestone';
  END IF;
  UPDATE public.academic_milestones SET
    milestone_type = p_milestone_type, title = trim(p_title),
    description = CASE WHEN p_description IS NULL THEN NULL ELSE NULLIF(trim(p_description), '') END,
    achieved_on = p_achieved_on
  WHERE id = p_milestone_id AND user_id = auth.uid()
    AND source_type = 'student_entered' AND verification_status = 'unverified'
  RETURNING * INTO v_result;
  IF v_result.id IS NULL THEN RAISE EXCEPTION 'Editable milestone not found'; END IF;
  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION private.delete_student_milestone(p_milestone_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, private
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  DELETE FROM public.academic_milestones
  WHERE id = p_milestone_id AND user_id = auth.uid()
    AND source_type = 'student_entered' AND verification_status = 'unverified';
  IF NOT FOUND THEN RAISE EXCEPTION 'Editable milestone not found'; END IF;
END;
$$;

CREATE OR REPLACE FUNCTION private.get_my_academic_summary()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, private
AS $$
  WITH semester_totals AS (
    SELECT rs.source_type, rs.verification_status, rs.institution_id,
      rs.programme_id, rs.academic_session_id, rs.semester_id, rs.level_id,
      sum(ri.credit_units) AS credit_units,
      sum(ri.credit_units * ri.grade_points) AS quality_points
    FROM public.result_sets rs
    JOIN public.result_items ri ON ri.result_set_id = rs.id
    WHERE rs.user_id = auth.uid()
    GROUP BY rs.source_type, rs.verification_status, rs.institution_id,
      rs.programme_id, rs.academic_session_id, rs.semester_id, rs.level_id
  ),
  semester_gpas AS (
    SELECT *, round(quality_points / NULLIF(credit_units, 0), 2) AS gpa
    FROM semester_totals
  ),
  cumulative AS (
    SELECT source_type, verification_status, sum(credit_units) AS credit_units,
      round(sum(quality_points) / NULLIF(sum(credit_units), 0), 2) AS cgpa
    FROM semester_gpas GROUP BY source_type, verification_status
  )
  SELECT jsonb_build_object(
    'user_id', auth.uid(),
    'semesters', coalesce((SELECT jsonb_agg(to_jsonb(s)
      ORDER BY academic_session_id, semester_id) FROM semester_gpas s), '[]'::jsonb),
    'cumulative', coalesce((SELECT jsonb_agg(to_jsonb(c)
      ORDER BY source_type) FROM cumulative c), '[]'::jsonb)
  );
$$;

CREATE OR REPLACE FUNCTION private.create_result_report(p_result_set_ids uuid[] DEFAULT NULL)
RETURNS public.result_reports
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, private
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_ids uuid[];
  v_snapshot jsonb;
  v_result public.result_reports;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT array_agg(rs.id ORDER BY rs.created_at, rs.id) INTO v_ids
  FROM public.result_sets rs
  WHERE rs.user_id = v_caller
    AND (p_result_set_ids IS NULL OR rs.id = ANY(p_result_set_ids));
  IF v_ids IS NULL OR (
    p_result_set_ids IS NOT NULL
    AND cardinality(v_ids) <> cardinality(p_result_set_ids)
  ) THEN
    RAISE EXCEPTION 'One or more result sets are unavailable';
  END IF;
  SELECT jsonb_build_object(
    'generated_at', now(),
    'summary', private.get_my_academic_summary(),
    'result_sets', jsonb_agg(
      to_jsonb(rs) || jsonb_build_object(
        'items', (SELECT coalesce(jsonb_agg(to_jsonb(ri)
          ORDER BY ri.course_code), '[]'::jsonb)
          FROM public.result_items ri WHERE ri.result_set_id = rs.id)
      ) ORDER BY rs.created_at, rs.id
    )
  ) INTO v_snapshot
  FROM public.result_sets rs WHERE rs.id = ANY(v_ids);
  INSERT INTO public.result_reports (user_id, created_by, result_set_ids, snapshot)
  VALUES (v_caller, v_caller, v_ids, v_snapshot)
  RETURNING * INTO v_result;
  RETURN v_result;
END;
$$;

-- ─── Public SECURITY INVOKER RPC surface ────────────────────────────────────

CREATE OR REPLACE FUNCTION public.create_student_result_set(
  p_institution_id uuid, p_programme_id uuid, p_academic_session_id uuid,
  p_semester_id uuid, p_level_id uuid, p_grading_scale_id uuid,
  p_title text, p_items jsonb
)
RETURNS public.result_sets
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.create_result_set(
  auth.uid(), p_institution_id, p_programme_id, p_academic_session_id,
  p_semester_id, p_level_id, p_grading_scale_id, p_title, p_items,
  'student_entered'
); $$;

CREATE OR REPLACE FUNCTION public.update_student_result_set(
  p_result_set_id uuid, p_title text, p_items jsonb
)
RETURNS public.result_sets
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.update_student_result_set(p_result_set_id, p_title, p_items); $$;

CREATE OR REPLACE FUNCTION public.delete_student_result_set(p_result_set_id uuid)
RETURNS void
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.delete_student_result_set(p_result_set_id); $$;

CREATE OR REPLACE FUNCTION public.publish_verified_result_set(
  p_target_user_id uuid, p_institution_id uuid, p_programme_id uuid,
  p_academic_session_id uuid, p_semester_id uuid, p_level_id uuid,
  p_grading_scale_id uuid, p_title text, p_items jsonb
)
RETURNS public.result_sets
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.create_result_set(
  p_target_user_id, p_institution_id, p_programme_id, p_academic_session_id,
  p_semester_id, p_level_id, p_grading_scale_id, p_title, p_items,
  'institution_verified'
); $$;

CREATE OR REPLACE FUNCTION public.create_student_progression(
  p_institution_id uuid, p_programme_id uuid, p_academic_session_id uuid,
  p_semester_id uuid, p_level_id uuid, p_progression_status text,
  p_started_on date DEFAULT NULL, p_completed_on date DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS public.academic_progressions
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.write_progression(
  auth.uid(), p_institution_id, p_programme_id, p_academic_session_id,
  p_semester_id, p_level_id, p_progression_status, p_started_on,
  p_completed_on, p_notes, 'student_entered'
); $$;

CREATE OR REPLACE FUNCTION public.publish_verified_progression(
  p_target_user_id uuid, p_institution_id uuid, p_programme_id uuid,
  p_academic_session_id uuid, p_semester_id uuid, p_level_id uuid,
  p_progression_status text, p_started_on date DEFAULT NULL,
  p_completed_on date DEFAULT NULL, p_notes text DEFAULT NULL
)
RETURNS public.academic_progressions
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.write_progression(
  p_target_user_id, p_institution_id, p_programme_id, p_academic_session_id,
  p_semester_id, p_level_id, p_progression_status, p_started_on,
  p_completed_on, p_notes, 'institution_verified'
); $$;

CREATE OR REPLACE FUNCTION public.update_student_progression(
  p_progression_id uuid, p_progression_status text,
  p_started_on date DEFAULT NULL, p_completed_on date DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS public.academic_progressions
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.update_student_progression(
  p_progression_id, p_progression_status, p_started_on, p_completed_on, p_notes
); $$;

CREATE OR REPLACE FUNCTION public.delete_student_progression(p_progression_id uuid)
RETURNS void
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.delete_student_progression(p_progression_id); $$;

CREATE OR REPLACE FUNCTION public.create_student_milestone(
  p_institution_id uuid, p_programme_id uuid, p_academic_session_id uuid,
  p_semester_id uuid, p_level_id uuid, p_milestone_type text, p_title text,
  p_description text, p_achieved_on date
)
RETURNS public.academic_milestones
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.write_milestone(
  auth.uid(), p_institution_id, p_programme_id, p_academic_session_id,
  p_semester_id, p_level_id, p_milestone_type, p_title, p_description,
  p_achieved_on, 'student_entered'
); $$;

CREATE OR REPLACE FUNCTION public.publish_verified_milestone(
  p_target_user_id uuid, p_institution_id uuid, p_programme_id uuid,
  p_academic_session_id uuid, p_semester_id uuid, p_level_id uuid,
  p_milestone_type text, p_title text, p_description text, p_achieved_on date
)
RETURNS public.academic_milestones
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.write_milestone(
  p_target_user_id, p_institution_id, p_programme_id, p_academic_session_id,
  p_semester_id, p_level_id, p_milestone_type, p_title, p_description,
  p_achieved_on, 'institution_verified'
); $$;

CREATE OR REPLACE FUNCTION public.update_student_milestone(
  p_milestone_id uuid, p_milestone_type text, p_title text,
  p_description text, p_achieved_on date
)
RETURNS public.academic_milestones
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.update_student_milestone(
  p_milestone_id, p_milestone_type, p_title, p_description, p_achieved_on
); $$;

CREATE OR REPLACE FUNCTION public.delete_student_milestone(p_milestone_id uuid)
RETURNS void
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.delete_student_milestone(p_milestone_id); $$;

CREATE OR REPLACE FUNCTION public.create_result_report(
  p_result_set_ids uuid[] DEFAULT NULL
)
RETURNS public.result_reports
LANGUAGE sql SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.create_result_report(p_result_set_ids); $$;

CREATE OR REPLACE FUNCTION public.get_my_academic_summary()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public, private
AS $$ SELECT private.get_my_academic_summary(); $$;

-- ─── Read-only RLS; every write is mediated by the RPCs above ────────────────

ALTER TABLE public.grading_scales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grading_scale_bands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.result_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.result_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_progressions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_milestones ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.grading_scales, public.grading_scale_bands,
  public.result_sets, public.result_items, public.academic_progressions,
  public.academic_milestones FROM anon, authenticated;
GRANT SELECT ON public.grading_scales, public.grading_scale_bands,
  public.result_sets, public.result_items, public.academic_progressions,
  public.academic_milestones TO authenticated;

CREATE POLICY grading_scales_authenticated_read
ON public.grading_scales FOR SELECT TO authenticated
USING (
  status = 'active'
  AND (
    institution_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.profile_affiliations pa
      WHERE pa.user_id = (SELECT auth.uid())
        AND pa.institution_id = grading_scales.institution_id
        AND pa.status = 'verified'
    )
  )
);

CREATE POLICY grading_scale_bands_authenticated_read
ON public.grading_scale_bands FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.grading_scales s
  WHERE s.id = grading_scale_bands.grading_scale_id
    AND s.status = 'active'
    AND (
      s.institution_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.profile_affiliations pa
        WHERE pa.user_id = (SELECT auth.uid())
          AND pa.institution_id = s.institution_id
          AND pa.status = 'verified'
      )
    )
));

CREATE POLICY result_sets_scoped_read
ON public.result_sets FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR (
    source_type = 'institution_verified'
    AND verification_status = 'verified'
    AND private.can_administer_result_scope(institution_id, programme_id)
  )
);

CREATE POLICY result_items_scoped_read
ON public.result_items FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.result_sets rs
  WHERE rs.id = result_items.result_set_id
    AND (
      rs.user_id = (SELECT auth.uid())
      OR (
        rs.source_type = 'institution_verified'
        AND rs.verification_status = 'verified'
        AND private.can_administer_result_scope(rs.institution_id, rs.programme_id)
      )
    )
));

CREATE POLICY academic_progressions_scoped_read
ON public.academic_progressions FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR (
    source_type = 'institution_verified'
    AND verification_status = 'verified'
    AND private.can_administer_result_scope(institution_id, programme_id)
  )
);

CREATE POLICY academic_milestones_scoped_read
ON public.academic_milestones FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR (
    source_type = 'institution_verified'
    AND verification_status = 'verified'
    AND private.can_administer_result_scope(institution_id, programme_id)
  )
);

REVOKE ALL ON FUNCTION private.can_administer_result_scope(uuid, uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.assert_result_scope(uuid, uuid, uuid, uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.replace_result_items(uuid, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.create_result_set(uuid, uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.update_student_result_set(uuid, text, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.delete_student_result_set(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.write_progression(uuid, uuid, uuid, uuid, uuid, uuid, text, date, date, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.update_student_progression(uuid, text, date, date, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.delete_student_progression(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.write_milestone(uuid, uuid, uuid, uuid, uuid, uuid, text, text, text, date, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.update_student_milestone(uuid, text, text, text, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.delete_student_milestone(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.get_my_academic_summary() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.create_result_report(uuid[]) FROM PUBLIC, anon;

-- Invoker wrappers and RLS expressions need these explicit private grants.
GRANT EXECUTE ON FUNCTION private.can_administer_result_scope(uuid, uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.create_result_set(uuid, uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.update_student_result_set(uuid, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION private.delete_student_result_set(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.write_progression(uuid, uuid, uuid, uuid, uuid, uuid, text, date, date, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.update_student_progression(uuid, text, date, date, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.delete_student_progression(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.write_milestone(uuid, uuid, uuid, uuid, uuid, uuid, text, text, text, date, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.update_student_milestone(uuid, text, text, text, date) TO authenticated;
GRANT EXECUTE ON FUNCTION private.delete_student_milestone(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.get_my_academic_summary() TO authenticated;
GRANT EXECUTE ON FUNCTION private.create_result_report(uuid[]) TO authenticated;

REVOKE ALL ON FUNCTION public.lookup_grade(uuid, numeric) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.weighted_gpa(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_student_result_set(uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_student_result_set(uuid, text, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_student_result_set(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.publish_verified_result_set(uuid, uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_student_progression(uuid, uuid, uuid, uuid, uuid, text, date, date, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.publish_verified_progression(uuid, uuid, uuid, uuid, uuid, uuid, text, date, date, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_student_progression(uuid, text, date, date, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_student_progression(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_student_milestone(uuid, uuid, uuid, uuid, uuid, text, text, text, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.publish_verified_milestone(uuid, uuid, uuid, uuid, uuid, uuid, text, text, text, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_student_milestone(uuid, text, text, text, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_student_milestone(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_result_report(uuid[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_academic_summary() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.lookup_grade(uuid, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.weighted_gpa(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_student_result_set(uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_student_result_set(uuid, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_student_result_set(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_verified_result_set(uuid, uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_student_progression(uuid, uuid, uuid, uuid, uuid, text, date, date, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_verified_progression(uuid, uuid, uuid, uuid, uuid, uuid, text, date, date, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_student_progression(uuid, text, date, date, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_student_progression(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_student_milestone(uuid, uuid, uuid, uuid, uuid, text, text, text, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_verified_milestone(uuid, uuid, uuid, uuid, uuid, uuid, text, text, text, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_student_milestone(uuid, text, text, text, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_student_milestone(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_result_report(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_academic_summary() TO authenticated;
