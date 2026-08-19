-- Academic courses, offerings, affiliations, roles, and has_academic_role.

CREATE TABLE public.academic_courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  department_id uuid NOT NULL,
  code text NOT NULL CHECK (char_length(trim(code)) BETWEEN 2 AND 32),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 200),
  description text,
  credit_units numeric(4,1) CHECK (credit_units >= 0 AND credit_units <= 60),
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_courses_department_scope_fkey
    FOREIGN KEY (department_id, institution_id)
    REFERENCES public.departments(id, institution_id)
    ON DELETE RESTRICT,
  UNIQUE (institution_id, department_id, code),
  UNIQUE (id, institution_id)
);

CREATE TABLE public.course_offerings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  course_id uuid NOT NULL,
  academic_session_id uuid NOT NULL,
  semester_id uuid NOT NULL,
  programme_id uuid NOT NULL,
  level_id uuid NOT NULL,
  section text NOT NULL DEFAULT '',
  capacity integer CHECK (capacity IS NULL OR capacity > 0),
  join_policy text NOT NULL DEFAULT 'approval'
    CHECK (join_policy IN ('open', 'code', 'approval', 'admin_only')),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'open', 'active', 'completed', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT course_offerings_course_scope_fkey
    FOREIGN KEY (course_id, institution_id)
    REFERENCES public.academic_courses(id, institution_id)
    ON DELETE RESTRICT,
  CONSTRAINT course_offerings_session_scope_fkey
    FOREIGN KEY (academic_session_id, institution_id)
    REFERENCES public.academic_sessions(id, institution_id)
    ON DELETE RESTRICT,
  CONSTRAINT course_offerings_semester_scope_fkey
    FOREIGN KEY (semester_id, institution_id, academic_session_id)
    REFERENCES public.semesters(id, institution_id, academic_session_id)
    ON DELETE RESTRICT,
  CONSTRAINT course_offerings_programme_scope_fkey
    FOREIGN KEY (programme_id, institution_id)
    REFERENCES public.programmes(id, institution_id)
    ON DELETE RESTRICT,
  CONSTRAINT course_offerings_level_scope_fkey
    FOREIGN KEY (level_id, institution_id, programme_id)
    REFERENCES public.levels(id, institution_id, programme_id)
    ON DELETE RESTRICT,
  UNIQUE (
    institution_id,
    course_id,
    academic_session_id,
    semester_id,
    programme_id,
    level_id,
    section
  ),
  UNIQUE (id, institution_id)
);

CREATE TABLE public.profile_affiliations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  affiliation_type text NOT NULL
    CHECK (affiliation_type IN ('student', 'lecturer', 'staff')),
  institution_identifier text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'verified', 'rejected', 'suspended', 'ended')),
  valid_from date,
  valid_to date,
  verification_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  verified_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (valid_to IS NULL OR valid_from IS NULL OR valid_to >= valid_from)
);

CREATE UNIQUE INDEX profile_affiliations_one_current_type
ON public.profile_affiliations (user_id, institution_id, affiliation_type)
WHERE status IN ('pending', 'verified', 'suspended');

CREATE TABLE public.role_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (
    role IN (
      'student',
      'lecturer',
      'course_representative',
      'department_admin',
      'faculty_admin',
      'institution_admin',
      'studly_super_admin'
    )
  ),
  institution_id uuid REFERENCES public.institutions(id) ON DELETE CASCADE,
  faculty_id uuid,
  department_id uuid,
  programme_id uuid,
  course_offering_id uuid,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'active', 'suspended', 'revoked', 'expired')),
  granted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  granted_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT role_assignments_faculty_scope_fkey
    FOREIGN KEY (faculty_id, institution_id)
    REFERENCES public.faculties(id, institution_id)
    ON DELETE CASCADE,
  CONSTRAINT role_assignments_department_scope_fkey
    FOREIGN KEY (department_id, institution_id, faculty_id)
    REFERENCES public.departments(id, institution_id, faculty_id)
    ON DELETE CASCADE,
  CONSTRAINT role_assignments_programme_scope_fkey
    FOREIGN KEY (programme_id, institution_id)
    REFERENCES public.programmes(id, institution_id)
    ON DELETE CASCADE,
  CONSTRAINT role_assignments_offering_scope_fkey
    FOREIGN KEY (course_offering_id, institution_id)
    REFERENCES public.course_offerings(id, institution_id)
    ON DELETE CASCADE,
  CONSTRAINT role_assignments_scope_check CHECK (
    (role = 'studly_super_admin'
      AND institution_id IS NULL
      AND faculty_id IS NULL
      AND department_id IS NULL
      AND programme_id IS NULL
      AND course_offering_id IS NULL)
    OR (role IN ('student', 'lecturer', 'institution_admin')
      AND institution_id IS NOT NULL
      AND faculty_id IS NULL
      AND department_id IS NULL
      AND programme_id IS NULL
      AND course_offering_id IS NULL)
    OR (role = 'faculty_admin'
      AND institution_id IS NOT NULL
      AND faculty_id IS NOT NULL
      AND department_id IS NULL
      AND programme_id IS NULL
      AND course_offering_id IS NULL)
    OR (role = 'department_admin'
      AND institution_id IS NOT NULL
      AND faculty_id IS NOT NULL
      AND department_id IS NOT NULL
      AND programme_id IS NULL
      AND course_offering_id IS NULL)
    OR (role = 'course_representative'
      AND institution_id IS NOT NULL
      AND course_offering_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX role_assignments_one_current_scope
ON public.role_assignments (
  user_id,
  role,
  COALESCE(institution_id, '00000000-0000-0000-0000-000000000000'::uuid),
  COALESCE(faculty_id, '00000000-0000-0000-0000-000000000000'::uuid),
  COALESCE(department_id, '00000000-0000-0000-0000-000000000000'::uuid),
  COALESCE(programme_id, '00000000-0000-0000-0000-000000000000'::uuid),
  COALESCE(course_offering_id, '00000000-0000-0000-0000-000000000000'::uuid)
)
WHERE status IN ('pending', 'active', 'suspended');

CREATE INDEX role_assignments_user_active_idx
ON public.role_assignments (user_id, role)
WHERE status = 'active';

CREATE OR REPLACE FUNCTION public.has_academic_role(
  required_roles text[],
  target_institution_id uuid DEFAULT NULL,
  target_faculty_id uuid DEFAULT NULL,
  target_department_id uuid DEFAULT NULL,
  target_programme_id uuid DEFAULT NULL,
  target_course_offering_id uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.is_studly_super_admin()
    OR EXISTS (
      SELECT 1
      FROM public.role_assignments ra
      WHERE ra.user_id = auth.uid()
        AND ra.status = 'active'
        AND ra.role = ANY(required_roles)
        AND (ra.expires_at IS NULL OR ra.expires_at > now())
        AND (
          ra.role = 'studly_super_admin'
          OR (
            target_institution_id IS NOT NULL
            AND ra.institution_id = target_institution_id
            AND (ra.faculty_id IS NULL OR ra.faculty_id = target_faculty_id)
            AND (ra.department_id IS NULL OR ra.department_id = target_department_id)
            AND (ra.programme_id IS NULL OR ra.programme_id = target_programme_id)
            AND (
              ra.course_offering_id IS NULL
              OR ra.course_offering_id = target_course_offering_id
            )
          )
        )
    )
  );
$$;

REVOKE ALL ON FUNCTION public.has_academic_role(
  text[], uuid, uuid, uuid, uuid, uuid
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_academic_role(
  text[], uuid, uuid, uuid, uuid, uuid
) TO authenticated;
