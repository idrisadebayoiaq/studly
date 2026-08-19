-- Phase 10 follow-up: indexes, RPCs, RLS for assignments/exams and personal study tables.

CREATE INDEX IF NOT EXISTS course_assignments_offering_idx
  ON public.course_assignments (course_offering_id, status, due_at);
CREATE INDEX IF NOT EXISTS course_assignments_institution_idx
  ON public.course_assignments (institution_id, published_at DESC);
CREATE INDEX IF NOT EXISTS course_assignment_attachments_asset_idx
  ON public.course_assignment_attachments (media_asset_id);
CREATE INDEX IF NOT EXISTS student_assignment_state_user_idx
  ON public.student_assignment_state (user_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS course_exams_offering_idx
  ON public.course_exams (course_offering_id, status, exam_at);
CREATE INDEX IF NOT EXISTS course_exams_institution_idx
  ON public.course_exams (institution_id, exam_at);
CREATE INDEX IF NOT EXISTS student_exam_state_user_idx
  ON public.student_exam_state (user_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS tasks_offering_idx
  ON public.tasks (course_offering_id) WHERE course_offering_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS notes_offering_idx
  ON public.notes (course_offering_id) WHERE course_offering_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS exams_offering_idx
  ON public.exams (course_offering_id) WHERE course_offering_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS study_sessions_offering_idx
  ON public.study_sessions (course_offering_id) WHERE course_offering_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS revision_plans_user_idx
  ON public.revision_plans (user_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS past_questions_user_idx
  ON public.past_questions (user_id, updated_at DESC);

DROP TRIGGER IF EXISTS course_assignments_updated_at ON public.course_assignments;
CREATE TRIGGER course_assignments_updated_at
BEFORE UPDATE ON public.course_assignments
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS student_assignment_state_updated_at ON public.student_assignment_state;
CREATE TRIGGER student_assignment_state_updated_at
BEFORE UPDATE ON public.student_assignment_state
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS course_exams_updated_at ON public.course_exams;
CREATE TRIGGER course_exams_updated_at
BEFORE UPDATE ON public.course_exams
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS student_exam_state_updated_at ON public.student_exam_state;
CREATE TRIGGER student_exam_state_updated_at
BEFORE UPDATE ON public.student_exam_state
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS revision_plans_updated_at ON public.revision_plans;
CREATE TRIGGER revision_plans_updated_at
BEFORE UPDATE ON public.revision_plans
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS past_questions_updated_at ON public.past_questions;
CREATE TRIGGER past_questions_updated_at
BEFORE UPDATE ON public.past_questions
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE OR REPLACE FUNCTION private.can_read_course_assignment(
  p_assignment_id uuid,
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
    FROM public.course_assignments a
    WHERE a.id = p_assignment_id
      AND (
        private.can_manage_course_offering(a.course_offering_id, p_user_id)
        OR (
          a.status = 'published'
          AND private.can_access_course_offering(a.course_offering_id, p_user_id)
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION private.can_read_course_exam(
  p_exam_id uuid,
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
    FROM public.course_exams e
    WHERE e.id = p_exam_id
      AND (
        private.can_manage_course_offering(e.course_offering_id, p_user_id)
        OR (
          e.status = 'published'
          AND private.can_access_course_offering(e.course_offering_id, p_user_id)
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION private.fan_out_course_assignment(
  p_assignment_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  target public.course_assignments;
  inserted_count integer;
BEGIN
  SELECT * INTO target
  FROM public.course_assignments
  WHERE id = p_assignment_id AND status = 'published';
  IF target.id IS NULL THEN
    RAISE EXCEPTION 'Published assignment not found';
  END IF;

  WITH recipients AS (
    SELECT ce.user_id
    FROM public.course_enrollments ce
    WHERE ce.course_offering_id = target.course_offering_id
      AND ce.institution_id = target.institution_id
      AND ce.status = 'enrolled'
  ),
  inserted AS (
    INSERT INTO public.notifications (user_id, type, title, body, data)
    SELECT
      r.user_id,
      'course_assignment',
      'New assignment: ' || target.title,
      CASE
        WHEN target.due_at IS NULL THEN 'An official assignment was published for your course.'
        ELSE 'Due ' || to_char(target.due_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC'
      END,
      jsonb_build_object(
        'type', 'course_assignment',
        'assignment_id', target.id,
        'course_offering_id', target.course_offering_id,
        'institution_id', target.institution_id
      )
    FROM recipients r
    RETURNING 1
  )
  SELECT count(*) INTO inserted_count FROM inserted;
  RETURN inserted_count;
END;
$$;

CREATE OR REPLACE FUNCTION private.fan_out_course_exam(
  p_exam_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  target public.course_exams;
  inserted_count integer;
BEGIN
  SELECT * INTO target
  FROM public.course_exams
  WHERE id = p_exam_id AND status = 'published';
  IF target.id IS NULL THEN
    RAISE EXCEPTION 'Published exam not found';
  END IF;

  WITH recipients AS (
    SELECT ce.user_id
    FROM public.course_enrollments ce
    WHERE ce.course_offering_id = target.course_offering_id
      AND ce.institution_id = target.institution_id
      AND ce.status = 'enrolled'
  ),
  inserted AS (
    INSERT INTO public.notifications (user_id, type, title, body, data)
    SELECT
      r.user_id,
      'course_exam',
      'Exam scheduled: ' || target.title,
      'Official exam at ' || to_char(target.exam_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC',
      jsonb_build_object(
        'type', 'course_exam',
        'exam_id', target.id,
        'course_offering_id', target.course_offering_id,
        'institution_id', target.institution_id
      )
    FROM recipients r
    RETURNING 1
  )
  SELECT count(*) INTO inserted_count FROM inserted;
  RETURN inserted_count;
END;
$$;

CREATE OR REPLACE FUNCTION private.publish_course_assignment(
  p_offering_id uuid,
  p_title text,
  p_description text DEFAULT NULL,
  p_due_at timestamptz DEFAULT NULL,
  p_media_asset_ids uuid[] DEFAULT '{}'::uuid[]
)
RETURNS public.course_assignments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  offering public.course_offerings;
  target public.course_assignments;
  invalid_asset_count integer;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT private.can_manage_course_offering(p_offering_id, caller) THEN
    RAISE EXCEPTION 'Not authorized to publish assignments for this course';
  END IF;
  IF char_length(trim(p_title)) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'Assignment title is invalid';
  END IF;
  IF p_description IS NOT NULL AND char_length(trim(p_description)) NOT BETWEEN 1 AND 8000 THEN
    RAISE EXCEPTION 'Assignment description is invalid';
  END IF;
  IF coalesce(array_length(p_media_asset_ids, 1), 0) > 5 THEN
    RAISE EXCEPTION 'At most five attachments are allowed';
  END IF;

  SELECT * INTO offering
  FROM public.course_offerings
  WHERE id = p_offering_id AND status IN ('open', 'active');
  IF offering.id IS NULL THEN
    RAISE EXCEPTION 'Course offering is not available';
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

  INSERT INTO public.course_assignments (
    institution_id, course_offering_id, author_id, title, description, due_at
  ) VALUES (
    offering.institution_id, offering.id, caller, trim(p_title),
    NULLIF(trim(p_description), ''), p_due_at
  )
  RETURNING * INTO target;

  INSERT INTO public.course_assignment_attachments (
    assignment_id, institution_id, media_asset_id
  )
  SELECT target.id, target.institution_id, asset_id
  FROM unnest(p_media_asset_ids) asset_id
  ON CONFLICT DO NOTHING;

  PERFORM private.fan_out_course_assignment(target.id);
  RETURN target;
END;
$$;

CREATE OR REPLACE FUNCTION private.archive_course_assignment(
  p_assignment_id uuid
)
RETURNS public.course_assignments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  target public.course_assignments;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO target FROM public.course_assignments WHERE id = p_assignment_id;
  IF target.id IS NULL THEN RAISE EXCEPTION 'Assignment not found'; END IF;
  IF NOT private.can_manage_course_offering(target.course_offering_id, caller) THEN
    RAISE EXCEPTION 'Not authorized to archive this assignment';
  END IF;
  UPDATE public.course_assignments
  SET status = 'archived'
  WHERE id = p_assignment_id
  RETURNING * INTO target;
  RETURN target;
END;
$$;

CREATE OR REPLACE FUNCTION private.upsert_student_assignment_state(
  p_assignment_id uuid,
  p_status text,
  p_personal_notes text DEFAULT NULL,
  p_reminder_at timestamptz DEFAULT NULL
)
RETURNS public.student_assignment_state
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  assignment public.course_assignments;
  result public.student_assignment_state;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_status NOT IN ('todo', 'in_progress', 'completed', 'submitted') THEN
    RAISE EXCEPTION 'Invalid assignment status';
  END IF;

  SELECT * INTO assignment
  FROM public.course_assignments
  WHERE id = p_assignment_id AND status = 'published';
  IF assignment.id IS NULL THEN
    RAISE EXCEPTION 'Published assignment not found';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.course_enrollments ce
    WHERE ce.course_offering_id = assignment.course_offering_id
      AND ce.user_id = caller
      AND ce.status = 'enrolled'
  ) THEN
    RAISE EXCEPTION 'Only enrolled students can update assignment progress';
  END IF;

  INSERT INTO public.student_assignment_state AS sas (
    assignment_id, institution_id, user_id, status, personal_notes, reminder_at, completed_at
  ) VALUES (
    assignment.id,
    assignment.institution_id,
    caller,
    p_status,
    NULLIF(trim(p_personal_notes), ''),
    p_reminder_at,
    CASE WHEN p_status IN ('completed', 'submitted') THEN now() ELSE NULL END
  )
  ON CONFLICT (assignment_id, user_id) DO UPDATE
  SET status = EXCLUDED.status,
      personal_notes = EXCLUDED.personal_notes,
      reminder_at = EXCLUDED.reminder_at,
      completed_at = CASE
        WHEN EXCLUDED.status IN ('completed', 'submitted') THEN coalesce(sas.completed_at, now())
        ELSE NULL
      END
  RETURNING * INTO result;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION private.publish_course_exam(
  p_offering_id uuid,
  p_title text,
  p_exam_at timestamptz,
  p_location text DEFAULT NULL,
  p_topics text DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS public.course_exams
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  offering public.course_offerings;
  target public.course_exams;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT private.can_manage_course_offering(p_offering_id, caller) THEN
    RAISE EXCEPTION 'Not authorized to publish exams for this course';
  END IF;
  IF char_length(trim(p_title)) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'Exam title is invalid';
  END IF;
  IF p_exam_at IS NULL THEN
    RAISE EXCEPTION 'Exam date is required';
  END IF;

  SELECT * INTO offering
  FROM public.course_offerings
  WHERE id = p_offering_id AND status IN ('open', 'active');
  IF offering.id IS NULL THEN
    RAISE EXCEPTION 'Course offering is not available';
  END IF;

  INSERT INTO public.course_exams (
    institution_id, course_offering_id, author_id, title, exam_at, location, topics, notes
  ) VALUES (
    offering.institution_id, offering.id, caller, trim(p_title), p_exam_at,
    NULLIF(trim(p_location), ''), NULLIF(trim(p_topics), ''), NULLIF(trim(p_notes), '')
  )
  RETURNING * INTO target;

  PERFORM private.fan_out_course_exam(target.id);
  RETURN target;
END;
$$;

CREATE OR REPLACE FUNCTION private.archive_course_exam(
  p_exam_id uuid
)
RETURNS public.course_exams
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  target public.course_exams;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO target FROM public.course_exams WHERE id = p_exam_id;
  IF target.id IS NULL THEN RAISE EXCEPTION 'Exam not found'; END IF;
  IF NOT private.can_manage_course_offering(target.course_offering_id, caller) THEN
    RAISE EXCEPTION 'Not authorized to archive this exam';
  END IF;
  UPDATE public.course_exams
  SET status = 'archived'
  WHERE id = p_exam_id
  RETURNING * INTO target;
  RETURN target;
END;
$$;

CREATE OR REPLACE FUNCTION private.upsert_student_exam_state(
  p_exam_id uuid,
  p_status text,
  p_personal_notes text DEFAULT NULL,
  p_reminder_at timestamptz DEFAULT NULL
)
RETURNS public.student_exam_state
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  caller uuid := auth.uid();
  exam public.course_exams;
  result public.student_exam_state;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_status NOT IN ('upcoming', 'studying', 'completed') THEN
    RAISE EXCEPTION 'Invalid exam status';
  END IF;

  SELECT * INTO exam
  FROM public.course_exams
  WHERE id = p_exam_id AND status = 'published';
  IF exam.id IS NULL THEN
    RAISE EXCEPTION 'Published exam not found';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.course_enrollments ce
    WHERE ce.course_offering_id = exam.course_offering_id
      AND ce.user_id = caller
      AND ce.status = 'enrolled'
  ) THEN
    RAISE EXCEPTION 'Only enrolled students can update exam progress';
  END IF;

  INSERT INTO public.student_exam_state AS ses (
    exam_id, institution_id, user_id, status, personal_notes, reminder_at, completed_at
  ) VALUES (
    exam.id,
    exam.institution_id,
    caller,
    p_status,
    NULLIF(trim(p_personal_notes), ''),
    p_reminder_at,
    CASE WHEN p_status = 'completed' THEN now() ELSE NULL END
  )
  ON CONFLICT (exam_id, user_id) DO UPDATE
  SET status = EXCLUDED.status,
      personal_notes = EXCLUDED.personal_notes,
      reminder_at = EXCLUDED.reminder_at,
      completed_at = CASE
        WHEN EXCLUDED.status = 'completed' THEN coalesce(ses.completed_at, now())
        ELSE NULL
      END
  RETURNING * INTO result;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.publish_course_assignment(
  p_offering_id uuid,
  p_title text,
  p_description text DEFAULT NULL,
  p_due_at timestamptz DEFAULT NULL,
  p_media_asset_ids uuid[] DEFAULT '{}'::uuid[]
)
RETURNS public.course_assignments
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT * FROM private.publish_course_assignment(
    p_offering_id, p_title, p_description, p_due_at, p_media_asset_ids
  );
$$;

CREATE OR REPLACE FUNCTION public.archive_course_assignment(p_assignment_id uuid)
RETURNS public.course_assignments
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT * FROM private.archive_course_assignment(p_assignment_id);
$$;

CREATE OR REPLACE FUNCTION public.upsert_student_assignment_state(
  p_assignment_id uuid,
  p_status text,
  p_personal_notes text DEFAULT NULL,
  p_reminder_at timestamptz DEFAULT NULL
)
RETURNS public.student_assignment_state
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT * FROM private.upsert_student_assignment_state(
    p_assignment_id, p_status, p_personal_notes, p_reminder_at
  );
$$;

CREATE OR REPLACE FUNCTION public.publish_course_exam(
  p_offering_id uuid,
  p_title text,
  p_exam_at timestamptz,
  p_location text DEFAULT NULL,
  p_topics text DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS public.course_exams
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT * FROM private.publish_course_exam(
    p_offering_id, p_title, p_exam_at, p_location, p_topics, p_notes
  );
$$;

CREATE OR REPLACE FUNCTION public.archive_course_exam(p_exam_id uuid)
RETURNS public.course_exams
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT * FROM private.archive_course_exam(p_exam_id);
$$;

CREATE OR REPLACE FUNCTION public.upsert_student_exam_state(
  p_exam_id uuid,
  p_status text,
  p_personal_notes text DEFAULT NULL,
  p_reminder_at timestamptz DEFAULT NULL
)
RETURNS public.student_exam_state
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT * FROM private.upsert_student_exam_state(
    p_exam_id, p_status, p_personal_notes, p_reminder_at
  );
$$;

ALTER TABLE public.course_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_assignment_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_assignment_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_exam_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.revision_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.past_questions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.course_assignments FROM anon, authenticated;
REVOKE ALL ON public.course_assignment_attachments FROM anon, authenticated;
REVOKE ALL ON public.student_assignment_state FROM anon, authenticated;
REVOKE ALL ON public.course_exams FROM anon, authenticated;
REVOKE ALL ON public.student_exam_state FROM anon, authenticated;
REVOKE ALL ON public.revision_plans FROM anon, authenticated;
REVOKE ALL ON public.past_questions FROM anon, authenticated;

GRANT SELECT ON public.course_assignments TO authenticated;
GRANT SELECT ON public.course_assignment_attachments TO authenticated;
GRANT SELECT ON public.student_assignment_state TO authenticated;
GRANT SELECT ON public.course_exams TO authenticated;
GRANT SELECT ON public.student_exam_state TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.revision_plans TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.past_questions TO authenticated;

DROP POLICY IF EXISTS course_assignments_select ON public.course_assignments;
CREATE POLICY course_assignments_select
ON public.course_assignments FOR SELECT TO authenticated
USING (private.can_read_course_assignment(id));

DROP POLICY IF EXISTS course_assignment_attachments_select ON public.course_assignment_attachments;
CREATE POLICY course_assignment_attachments_select
ON public.course_assignment_attachments FOR SELECT TO authenticated
USING (private.can_read_course_assignment(assignment_id));

DROP POLICY IF EXISTS student_assignment_state_select ON public.student_assignment_state;
CREATE POLICY student_assignment_state_select
ON public.student_assignment_state FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR private.can_manage_course_offering((
    SELECT a.course_offering_id FROM public.course_assignments a WHERE a.id = assignment_id
  ))
);

DROP POLICY IF EXISTS course_exams_select ON public.course_exams;
CREATE POLICY course_exams_select
ON public.course_exams FOR SELECT TO authenticated
USING (private.can_read_course_exam(id));

DROP POLICY IF EXISTS student_exam_state_select ON public.student_exam_state;
CREATE POLICY student_exam_state_select
ON public.student_exam_state FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR private.can_manage_course_offering((
    SELECT e.course_offering_id FROM public.course_exams e WHERE e.id = exam_id
  ))
);

DROP POLICY IF EXISTS revision_plans_own ON public.revision_plans;
CREATE POLICY revision_plans_own
ON public.revision_plans FOR ALL TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS past_questions_own ON public.past_questions;
CREATE POLICY past_questions_own
ON public.past_questions FOR ALL TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS course_assignment_media_read ON public.media_assets;
CREATE POLICY course_assignment_media_read
ON public.media_assets FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.course_assignment_attachments caa
    WHERE caa.media_asset_id = media_assets.id
      AND private.can_read_course_assignment(caa.assignment_id)
  )
);

DROP POLICY IF EXISTS course_assignment_files_select ON storage.objects;
CREATE POLICY course_assignment_files_select
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'private-files'
  AND EXISTS (
    SELECT 1
    FROM public.media_assets ma
    JOIN public.course_assignment_attachments caa ON caa.media_asset_id = ma.id
    WHERE ma.bucket = storage.objects.bucket_id
      AND ma.storage_path = storage.objects.name
      AND private.can_read_course_assignment(caa.assignment_id)
  )
);

GRANT EXECUTE ON FUNCTION private.can_read_course_assignment(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_read_course_exam(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.fan_out_course_assignment(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.fan_out_course_exam(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.publish_course_assignment(uuid, text, text, timestamptz, uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION private.archive_course_assignment(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.upsert_student_assignment_state(uuid, text, text, timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION private.publish_course_exam(uuid, text, timestamptz, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.archive_course_exam(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.upsert_student_exam_state(uuid, text, text, timestamptz) TO authenticated;

GRANT EXECUTE ON FUNCTION public.publish_course_assignment(uuid, text, text, timestamptz, uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.archive_course_assignment(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_student_assignment_state(uuid, text, text, timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_course_exam(uuid, text, timestamptz, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.archive_course_exam(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_student_exam_state(uuid, text, text, timestamptz) TO authenticated;

REVOKE ALL ON FUNCTION public.publish_course_assignment(uuid, text, text, timestamptz, uuid[]) FROM anon;
REVOKE ALL ON FUNCTION public.archive_course_assignment(uuid) FROM anon;
REVOKE ALL ON FUNCTION public.upsert_student_assignment_state(uuid, text, text, timestamptz) FROM anon;
REVOKE ALL ON FUNCTION public.publish_course_exam(uuid, text, timestamptz, text, text, text) FROM anon;
REVOKE ALL ON FUNCTION public.archive_course_exam(uuid) FROM anon;
REVOKE ALL ON FUNCTION public.upsert_student_exam_state(uuid, text, text, timestamptz) FROM anon;
