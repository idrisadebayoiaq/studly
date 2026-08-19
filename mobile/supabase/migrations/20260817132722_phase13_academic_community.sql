-- Phase 13: scoped academic community spaces, memberships, and discussions.

CREATE TABLE public.academic_spaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  scope_type text NOT NULL
    CHECK (scope_type IN ('institution', 'faculty', 'department', 'programme', 'course')),
  scope_id uuid,
  faculty_id uuid,
  department_id uuid,
  programme_id uuid,
  course_offering_id uuid,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 160),
  description text CHECK (description IS NULL OR char_length(description) <= 2000),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  is_official boolean NOT NULL DEFAULT false,
  is_open boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_spaces_faculty_scope_fkey
    FOREIGN KEY (faculty_id, institution_id)
    REFERENCES public.faculties(id, institution_id) ON DELETE CASCADE,
  CONSTRAINT academic_spaces_department_scope_fkey
    FOREIGN KEY (department_id, institution_id, faculty_id)
    REFERENCES public.departments(id, institution_id, faculty_id) ON DELETE CASCADE,
  CONSTRAINT academic_spaces_programme_scope_fkey
    FOREIGN KEY (programme_id, institution_id)
    REFERENCES public.programmes(id, institution_id) ON DELETE CASCADE,
  CONSTRAINT academic_spaces_offering_scope_fkey
    FOREIGN KEY (course_offering_id, institution_id)
    REFERENCES public.course_offerings(id, institution_id) ON DELETE CASCADE,
  CONSTRAINT academic_spaces_scope_shape_check CHECK (
    (scope_type = 'institution'
      AND faculty_id IS NULL AND department_id IS NULL
      AND programme_id IS NULL AND course_offering_id IS NULL)
    OR
    (scope_type = 'faculty'
      AND faculty_id IS NOT NULL AND department_id IS NULL
      AND programme_id IS NULL AND course_offering_id IS NULL
      AND scope_id = faculty_id)
    OR
    (scope_type = 'department'
      AND faculty_id IS NOT NULL AND department_id IS NOT NULL
      AND programme_id IS NULL AND course_offering_id IS NULL
      AND scope_id = department_id)
    OR
    (scope_type = 'programme'
      AND faculty_id IS NOT NULL AND department_id IS NOT NULL
      AND programme_id IS NOT NULL AND course_offering_id IS NULL
      AND scope_id = programme_id)
    OR
    (scope_type = 'course'
      AND faculty_id IS NOT NULL AND department_id IS NOT NULL
      AND programme_id IS NOT NULL AND course_offering_id IS NOT NULL
      AND scope_id = course_offering_id)
  )
);

CREATE UNIQUE INDEX academic_spaces_official_course_idx
  ON public.academic_spaces (course_offering_id)
  WHERE scope_type = 'course' AND is_official = true;

CREATE TABLE public.academic_space_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_space_id uuid NOT NULL REFERENCES public.academic_spaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member'
    CHECK (role IN ('member', 'moderator', 'admin')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (academic_space_id, user_id)
);

CREATE TABLE public.academic_discussions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_space_id uuid NOT NULL REFERENCES public.academic_spaces(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 180),
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 6000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX academic_spaces_institution_idx
  ON public.academic_spaces (institution_id, scope_type, created_at DESC);
CREATE INDEX academic_space_memberships_user_idx
  ON public.academic_space_memberships (user_id, joined_at DESC);
CREATE INDEX academic_discussions_space_idx
  ON public.academic_discussions (academic_space_id, created_at DESC);

CREATE TRIGGER academic_spaces_updated_at
BEFORE UPDATE ON public.academic_spaces
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER academic_discussions_updated_at
BEFORE UPDATE ON public.academic_discussions
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS context_type text
    CHECK (context_type IS NULL OR context_type IN ('direct', 'course', 'study', 'legacy_group')),
  ADD COLUMN IF NOT EXISTS course_offering_id uuid
    REFERENCES public.course_offerings(id) ON DELETE SET NULL;

ALTER TABLE public.reports
  ADD COLUMN IF NOT EXISTS reported_academic_discussion_id uuid
    REFERENCES public.academic_discussions(id) ON DELETE SET NULL;

CREATE INDEX conversations_course_offering_idx
  ON public.conversations (course_offering_id)
  WHERE course_offering_id IS NOT NULL;
