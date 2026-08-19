-- Phase 11: results, CGPA, and academic journey data model.
-- Includes the complete authoritative schema, RPC, RLS, and reporting surface.

-- ─── Grading scales ──────────────────────────────────────────────────────────

CREATE TABLE public.grading_scales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid REFERENCES public.institutions(id) ON DELETE CASCADE,
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,63}$'),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 120),
  max_grade_points numeric(4,2) NOT NULL
    CHECK (max_grade_points > 0 AND max_grade_points <= 10),
  is_system boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'archived')),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT grading_scales_system_scope_check CHECK (
    (is_system AND institution_id IS NULL AND created_by IS NULL)
    OR
    (NOT is_system AND institution_id IS NOT NULL)
  ),
  UNIQUE (slug),
  UNIQUE (id, institution_id)
);

CREATE TABLE public.grading_scale_bands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  grading_scale_id uuid NOT NULL
    REFERENCES public.grading_scales(id) ON DELETE CASCADE,
  min_score numeric(5,2) NOT NULL
    CHECK (min_score >= 0 AND min_score <= 100),
  max_score numeric(5,2) NOT NULL
    CHECK (max_score >= 0 AND max_score <= 100),
  letter_grade text NOT NULL
    CHECK (char_length(trim(letter_grade)) BETWEEN 1 AND 12),
  grade_points numeric(4,2) NOT NULL
    CHECK (grade_points >= 0 AND grade_points <= 10),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT grading_scale_bands_range_check CHECK (max_score >= min_score),
  UNIQUE (grading_scale_id, letter_grade)
);

CREATE OR REPLACE FUNCTION private.enforce_grading_scale_bands()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  v_scale_id uuid;
  v_band_count integer;
  v_min_score numeric;
  v_max_score numeric;
  v_has_gap_or_overlap boolean;
BEGIN
  FOR v_scale_id IN
    SELECT DISTINCT scale_id
    FROM unnest(
      ARRAY[
        CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN NEW.grading_scale_id END,
        CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN OLD.grading_scale_id END
      ]::uuid[]
    ) AS changed(scale_id)
    WHERE scale_id IS NOT NULL
  LOOP
    -- A cascading scale deletion does not need band validation.
    IF NOT EXISTS (
      SELECT 1 FROM public.grading_scales WHERE id = v_scale_id
    ) THEN
      CONTINUE;
    END IF;

    SELECT
      count(*),
      min(min_score),
      max(max_score),
      coalesce(
        bool_or(previous_max IS NOT NULL AND min_score <> previous_max + 0.01),
        false
      )
    INTO v_band_count, v_min_score, v_max_score, v_has_gap_or_overlap
    FROM (
      SELECT
        min_score,
        max_score,
        lag(max_score) OVER (ORDER BY min_score, max_score, id) AS previous_max
      FROM public.grading_scale_bands
      WHERE grading_scale_id = v_scale_id
    ) ordered_bands;

    IF v_band_count = 0
      OR v_min_score <> 0.00
      OR v_max_score <> 100.00
      OR v_has_gap_or_overlap
    THEN
      RAISE EXCEPTION
        'Grading scale % bands must be non-overlapping and continuously cover 0.00 through 100.00',
        v_scale_id;
    END IF;
  END LOOP;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE CONSTRAINT TRIGGER grading_scale_bands_integrity
AFTER INSERT OR UPDATE OR DELETE ON public.grading_scale_bands
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION private.enforce_grading_scale_bands();

INSERT INTO public.grading_scales (
  slug,
  name,
  max_grade_points,
  is_system
)
VALUES
  ('standard-5-0', 'Standard 5.0 Scale', 5.00, true),
  ('standard-4-0', 'Standard 4.0 Scale', 4.00, true);

INSERT INTO public.grading_scale_bands (
  grading_scale_id,
  min_score,
  max_score,
  letter_grade,
  grade_points
)
SELECT
  scale.id,
  band.min_score,
  band.max_score,
  band.letter_grade,
  band.grade_points
FROM public.grading_scales AS scale
CROSS JOIN (
  VALUES
    (70.00::numeric, 100.00::numeric, 'A'::text, 5.00::numeric),
    (60.00::numeric,  69.99::numeric, 'B'::text, 4.00::numeric),
    (50.00::numeric,  59.99::numeric, 'C'::text, 3.00::numeric),
    (45.00::numeric,  49.99::numeric, 'D'::text, 2.00::numeric),
    (40.00::numeric,  44.99::numeric, 'E'::text, 1.00::numeric),
    ( 0.00::numeric,  39.99::numeric, 'F'::text, 0.00::numeric)
) AS band(min_score, max_score, letter_grade, grade_points)
WHERE scale.slug = 'standard-5-0';

INSERT INTO public.grading_scale_bands (
  grading_scale_id,
  min_score,
  max_score,
  letter_grade,
  grade_points
)
SELECT
  scale.id,
  band.min_score,
  band.max_score,
  band.letter_grade,
  band.grade_points
FROM public.grading_scales AS scale
CROSS JOIN (
  VALUES
    (70.00::numeric, 100.00::numeric, 'A'::text, 4.00::numeric),
    (60.00::numeric,  69.99::numeric, 'B'::text, 3.00::numeric),
    (50.00::numeric,  59.99::numeric, 'C'::text, 2.00::numeric),
    (45.00::numeric,  49.99::numeric, 'D'::text, 1.00::numeric),
    ( 0.00::numeric,  44.99::numeric, 'F'::text, 0.00::numeric)
) AS band(min_score, max_score, letter_grade, grade_points)
WHERE scale.slug = 'standard-4-0';

SET CONSTRAINTS grading_scale_bands_integrity IMMEDIATE;

-- ─── Semester result records ─────────────────────────────────────────────────

CREATE TABLE public.result_sets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  institution_id uuid NOT NULL
    REFERENCES public.institutions(id) ON DELETE RESTRICT,
  academic_session_id uuid NOT NULL,
  semester_id uuid NOT NULL,
  programme_id uuid NOT NULL,
  level_id uuid NOT NULL,
  grading_scale_id uuid NOT NULL
    REFERENCES public.grading_scales(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
  source_type text NOT NULL
    CHECK (source_type IN ('student_entered', 'institution_verified')),
  verification_status text NOT NULL
    CHECK (verification_status IN ('unverified', 'verified')),
  verified_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  verified_at timestamptz,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT result_sets_session_scope_fkey
    FOREIGN KEY (academic_session_id, institution_id)
    REFERENCES public.academic_sessions(id, institution_id)
    ON DELETE RESTRICT,
  CONSTRAINT result_sets_semester_scope_fkey
    FOREIGN KEY (semester_id, institution_id, academic_session_id)
    REFERENCES public.semesters(id, institution_id, academic_session_id)
    ON DELETE RESTRICT,
  CONSTRAINT result_sets_programme_scope_fkey
    FOREIGN KEY (programme_id, institution_id)
    REFERENCES public.programmes(id, institution_id)
    ON DELETE RESTRICT,
  CONSTRAINT result_sets_level_scope_fkey
    FOREIGN KEY (level_id, institution_id, programme_id)
    REFERENCES public.levels(id, institution_id, programme_id)
    ON DELETE RESTRICT,
  CONSTRAINT result_sets_source_verification_check CHECK (
    (
      source_type = 'student_entered'
      AND verification_status = 'unverified'
      AND verified_by IS NULL
      AND verified_at IS NULL
      AND created_by = user_id
    )
    OR
    (
      source_type = 'institution_verified'
      AND verification_status = 'verified'
      AND verified_by IS NOT NULL
      AND verified_at IS NOT NULL
      AND created_by = verified_by
    )
  ),
  UNIQUE (id, institution_id),
  UNIQUE (id, institution_id, source_type, verification_status)
);

CREATE TABLE public.result_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  result_set_id uuid NOT NULL,
  institution_id uuid NOT NULL,
  source_type text NOT NULL
    CHECK (source_type IN ('student_entered', 'institution_verified')),
  verification_status text NOT NULL
    CHECK (verification_status IN ('unverified', 'verified')),
  course_offering_id uuid,
  course_code text NOT NULL
    CHECK (char_length(trim(course_code)) BETWEEN 1 AND 32),
  course_title text NOT NULL
    CHECK (char_length(trim(course_title)) BETWEEN 1 AND 200),
  credit_units numeric(5,2) NOT NULL
    CHECK (credit_units > 0 AND credit_units <= 60),
  score numeric(5,2) NOT NULL CHECK (score >= 0 AND score <= 100),
  letter_grade text NOT NULL
    CHECK (char_length(trim(letter_grade)) BETWEEN 1 AND 12),
  grade_points numeric(4,2) NOT NULL
    CHECK (grade_points >= 0 AND grade_points <= 10),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT result_items_result_set_scope_fkey
    FOREIGN KEY (
      result_set_id,
      institution_id,
      source_type,
      verification_status
    )
    REFERENCES public.result_sets (
      id,
      institution_id,
      source_type,
      verification_status
    )
    ON DELETE CASCADE,
  CONSTRAINT result_items_offering_scope_fkey
    FOREIGN KEY (course_offering_id, institution_id)
    REFERENCES public.course_offerings(id, institution_id)
    ON DELETE RESTRICT,
  CONSTRAINT result_items_source_verification_check CHECK (
    (source_type = 'student_entered' AND verification_status = 'unverified')
    OR
    (source_type = 'institution_verified' AND verification_status = 'verified')
  ),
  UNIQUE (result_set_id, course_code)
);

-- ─── Academic journey ────────────────────────────────────────────────────────

CREATE TABLE public.academic_progressions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  institution_id uuid NOT NULL
    REFERENCES public.institutions(id) ON DELETE RESTRICT,
  academic_session_id uuid NOT NULL,
  semester_id uuid NOT NULL,
  programme_id uuid NOT NULL,
  level_id uuid NOT NULL,
  progression_status text NOT NULL
    CHECK (
      progression_status IN (
        'in_progress',
        'completed',
        'repeated',
        'withdrawn'
      )
    ),
  started_on date,
  completed_on date,
  notes text CHECK (notes IS NULL OR char_length(notes) <= 4000),
  source_type text NOT NULL
    CHECK (source_type IN ('student_entered', 'institution_verified')),
  verification_status text NOT NULL
    CHECK (verification_status IN ('unverified', 'verified')),
  verified_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  verified_at timestamptz,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_progressions_session_scope_fkey
    FOREIGN KEY (academic_session_id, institution_id)
    REFERENCES public.academic_sessions(id, institution_id)
    ON DELETE RESTRICT,
  CONSTRAINT academic_progressions_semester_scope_fkey
    FOREIGN KEY (semester_id, institution_id, academic_session_id)
    REFERENCES public.semesters(id, institution_id, academic_session_id)
    ON DELETE RESTRICT,
  CONSTRAINT academic_progressions_programme_scope_fkey
    FOREIGN KEY (programme_id, institution_id)
    REFERENCES public.programmes(id, institution_id)
    ON DELETE RESTRICT,
  CONSTRAINT academic_progressions_level_scope_fkey
    FOREIGN KEY (level_id, institution_id, programme_id)
    REFERENCES public.levels(id, institution_id, programme_id)
    ON DELETE RESTRICT,
  CONSTRAINT academic_progressions_dates_check CHECK (
    completed_on IS NULL OR started_on IS NULL OR completed_on >= started_on
  ),
  CONSTRAINT academic_progressions_source_verification_check CHECK (
    (
      source_type = 'student_entered'
      AND verification_status = 'unverified'
      AND verified_by IS NULL
      AND verified_at IS NULL
      AND created_by = user_id
    )
    OR
    (
      source_type = 'institution_verified'
      AND verification_status = 'verified'
      AND verified_by IS NOT NULL
      AND verified_at IS NOT NULL
      AND created_by = verified_by
    )
  )
);

CREATE TABLE public.academic_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  institution_id uuid NOT NULL
    REFERENCES public.institutions(id) ON DELETE RESTRICT,
  academic_session_id uuid NOT NULL,
  semester_id uuid NOT NULL,
  programme_id uuid NOT NULL,
  level_id uuid NOT NULL,
  milestone_type text NOT NULL
    CHECK (
      milestone_type IN (
        'admission',
        'level_completed',
        'graduation',
        'award',
        'honour',
        'other'
      )
    ),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
  description text
    CHECK (description IS NULL OR char_length(description) <= 4000),
  achieved_on date NOT NULL,
  source_type text NOT NULL
    CHECK (source_type IN ('student_entered', 'institution_verified')),
  verification_status text NOT NULL
    CHECK (verification_status IN ('unverified', 'verified')),
  verified_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  verified_at timestamptz,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_milestones_session_scope_fkey
    FOREIGN KEY (academic_session_id, institution_id)
    REFERENCES public.academic_sessions(id, institution_id)
    ON DELETE RESTRICT,
  CONSTRAINT academic_milestones_semester_scope_fkey
    FOREIGN KEY (semester_id, institution_id, academic_session_id)
    REFERENCES public.semesters(id, institution_id, academic_session_id)
    ON DELETE RESTRICT,
  CONSTRAINT academic_milestones_programme_scope_fkey
    FOREIGN KEY (programme_id, institution_id)
    REFERENCES public.programmes(id, institution_id)
    ON DELETE RESTRICT,
  CONSTRAINT academic_milestones_level_scope_fkey
    FOREIGN KEY (level_id, institution_id, programme_id)
    REFERENCES public.levels(id, institution_id, programme_id)
    ON DELETE RESTRICT,
  CONSTRAINT academic_milestones_source_verification_check CHECK (
    (
      source_type = 'student_entered'
      AND verification_status = 'unverified'
      AND verified_by IS NULL
      AND verified_at IS NULL
      AND created_by = user_id
    )
    OR
    (
      source_type = 'institution_verified'
      AND verification_status = 'verified'
      AND verified_by IS NOT NULL
      AND verified_at IS NOT NULL
      AND created_by = verified_by
    )
  )
);

-- ─── Immutable owner-only report snapshots ──────────────────────────────────

CREATE TABLE public.result_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  result_set_ids uuid[] NOT NULL
    CHECK (cardinality(result_set_ids) BETWEEN 1 AND 100),
  snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT result_reports_owner_check CHECK (created_by = user_id)
);

CREATE OR REPLACE FUNCTION private.reject_result_report_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
BEGIN
  RAISE EXCEPTION 'Result report snapshots are immutable';
END;
$$;

CREATE TRIGGER result_reports_immutable
BEFORE UPDATE OR DELETE ON public.result_reports
FOR EACH ROW EXECUTE FUNCTION private.reject_result_report_mutation();

-- ─── Indexes ─────────────────────────────────────────────────────────────────

CREATE INDEX grading_scales_institution_status_idx
ON public.grading_scales (institution_id, status);

CREATE INDEX grading_scale_bands_lookup_idx
ON public.grading_scale_bands (grading_scale_id, min_score, max_score);

CREATE INDEX result_sets_user_scope_idx
ON public.result_sets (
  user_id,
  academic_session_id,
  semester_id,
  source_type,
  verification_status
);

CREATE INDEX result_sets_institution_scope_idx
ON public.result_sets (
  institution_id,
  programme_id,
  academic_session_id,
  semester_id,
  level_id
);

CREATE INDEX result_sets_grading_scale_idx
ON public.result_sets (grading_scale_id);

CREATE INDEX result_items_result_set_idx
ON public.result_items (result_set_id, institution_id);

CREATE INDEX result_items_course_offering_idx
ON public.result_items (course_offering_id, institution_id)
WHERE course_offering_id IS NOT NULL;

CREATE INDEX academic_progressions_user_idx
ON public.academic_progressions (
  user_id,
  academic_session_id,
  semester_id,
  source_type
);

CREATE INDEX academic_progressions_institution_scope_idx
ON public.academic_progressions (
  institution_id,
  programme_id,
  academic_session_id,
  semester_id,
  level_id
);

CREATE INDEX academic_milestones_user_date_idx
ON public.academic_milestones (user_id, achieved_on DESC);

CREATE INDEX academic_milestones_institution_scope_idx
ON public.academic_milestones (
  institution_id,
  programme_id,
  academic_session_id,
  semester_id,
  level_id
);

CREATE INDEX result_reports_user_created_idx
ON public.result_reports (user_id, created_at DESC);

-- ─── updated_at triggers ─────────────────────────────────────────────────────

CREATE TRIGGER grading_scales_updated_at
BEFORE UPDATE ON public.grading_scales
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER result_sets_updated_at
BEFORE UPDATE ON public.result_sets
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER academic_progressions_updated_at
BEFORE UPDATE ON public.academic_progressions
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER academic_milestones_updated_at
BEFORE UPDATE ON public.academic_milestones
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- ─── Owner-only report access ────────────────────────────────────────────────

ALTER TABLE public.result_reports ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.result_reports FROM anon, authenticated;
GRANT SELECT ON TABLE public.result_reports TO authenticated;

CREATE POLICY result_reports_owner_select
ON public.result_reports
FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));

REVOKE ALL ON FUNCTION private.enforce_grading_scale_bands() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.reject_result_report_mutation() FROM PUBLIC, anon, authenticated;
