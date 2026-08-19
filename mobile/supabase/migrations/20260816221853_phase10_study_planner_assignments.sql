-- Phase 10: official assignments/exams, personal planner links, revision and past questions.

-- ─── Official course assignments ───
CREATE TABLE public.course_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  course_offering_id uuid NOT NULL,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
  description text CHECK (description IS NULL OR char_length(trim(description)) BETWEEN 1 AND 8000),
  due_at timestamptz,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'archived')),
  source_type text NOT NULL DEFAULT 'official' CHECK (source_type = 'official'),
  verification_status text NOT NULL DEFAULT 'verified' CHECK (verification_status = 'verified'),
  published_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, institution_id),
  CONSTRAINT course_assignments_offering_scope_fkey
    FOREIGN KEY (course_offering_id, institution_id)
    REFERENCES public.course_offerings(id, institution_id) ON DELETE CASCADE
);

CREATE TABLE public.course_assignment_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL,
  institution_id uuid NOT NULL,
  media_asset_id uuid NOT NULL REFERENCES public.media_assets(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, media_asset_id),
  CONSTRAINT course_assignment_attachments_assignment_fkey
    FOREIGN KEY (assignment_id, institution_id)
    REFERENCES public.course_assignments(id, institution_id) ON DELETE CASCADE
);

CREATE TABLE public.student_assignment_state (
  assignment_id uuid NOT NULL,
  institution_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'todo'
    CHECK (status IN ('todo', 'in_progress', 'completed', 'submitted')),
  personal_notes text CHECK (
    personal_notes IS NULL OR char_length(trim(personal_notes)) BETWEEN 1 AND 4000
  ),
  reminder_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (assignment_id, user_id),
  CONSTRAINT student_assignment_state_assignment_fkey
    FOREIGN KEY (assignment_id, institution_id)
    REFERENCES public.course_assignments(id, institution_id) ON DELETE CASCADE
);

-- ─── Official course exams ───
CREATE TABLE public.course_exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  course_offering_id uuid NOT NULL,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
  exam_at timestamptz NOT NULL,
  location text CHECK (location IS NULL OR char_length(trim(location)) BETWEEN 1 AND 200),
  topics text CHECK (topics IS NULL OR char_length(trim(topics)) BETWEEN 1 AND 4000),
  notes text CHECK (notes IS NULL OR char_length(trim(notes)) BETWEEN 1 AND 4000),
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'archived')),
  source_type text NOT NULL DEFAULT 'official' CHECK (source_type = 'official'),
  verification_status text NOT NULL DEFAULT 'verified' CHECK (verification_status = 'verified'),
  published_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, institution_id),
  CONSTRAINT course_exams_offering_scope_fkey
    FOREIGN KEY (course_offering_id, institution_id)
    REFERENCES public.course_offerings(id, institution_id) ON DELETE CASCADE
);

CREATE TABLE public.student_exam_state (
  exam_id uuid NOT NULL,
  institution_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'upcoming'
    CHECK (status IN ('upcoming', 'studying', 'completed')),
  personal_notes text CHECK (
    personal_notes IS NULL OR char_length(trim(personal_notes)) BETWEEN 1 AND 4000
  ),
  reminder_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (exam_id, user_id),
  CONSTRAINT student_exam_state_exam_fkey
    FOREIGN KEY (exam_id, institution_id)
    REFERENCES public.course_exams(id, institution_id) ON DELETE CASCADE
);

-- ─── Personal planner / study enhancements ───
ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS course_offering_id uuid
    REFERENCES public.course_offerings(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS linked_assignment_id uuid
    REFERENCES public.course_assignments(id) ON DELETE SET NULL;

ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS course_offering_id uuid
    REFERENCES public.course_offerings(id) ON DELETE SET NULL;

ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS course_offering_id uuid
    REFERENCES public.course_offerings(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS linked_exam_id uuid
    REFERENCES public.course_exams(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'personal'
    CHECK (source_type = 'personal'),
  ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'unverified'
    CHECK (verification_status = 'unverified');

ALTER TABLE public.study_sessions
  ADD COLUMN IF NOT EXISTS course_offering_id uuid
    REFERENCES public.course_offerings(id) ON DELETE SET NULL;

ALTER TABLE public.goals
  ADD COLUMN IF NOT EXISTS course_offering_id uuid
    REFERENCES public.course_offerings(id) ON DELETE SET NULL;

CREATE TABLE public.revision_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_offering_id uuid REFERENCES public.course_offerings(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
  target_exam_at timestamptz,
  plan_notes text CHECK (
    plan_notes IS NULL OR char_length(trim(plan_notes)) BETWEEN 1 AND 8000
  ),
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'completed', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.past_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_offering_id uuid REFERENCES public.course_offerings(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
  exam_year integer CHECK (exam_year IS NULL OR exam_year BETWEEN 1990 AND 2100),
  question_text text CHECK (
    question_text IS NULL OR char_length(trim(question_text)) BETWEEN 1 AND 12000
  ),
  notes text CHECK (notes IS NULL OR char_length(trim(notes)) BETWEEN 1 AND 4000),
  media_asset_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
