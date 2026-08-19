-- Additive academic hierarchy and server-authoritative scoped roles.
-- Legacy schools/courses remain untouched until their client reads are migrated.

CREATE TABLE public.institutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 180),
  normalized_name text NOT NULL,
  country_code text NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  city text,
  domain text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'active', 'suspended', 'archived')),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  verified_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT institutions_normalized_name_check
    CHECK (normalized_name = lower(trim(name))),
  CONSTRAINT institutions_name_country_unique
    UNIQUE (normalized_name, country_code)
);

CREATE TABLE public.institution_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  proposed_name text NOT NULL CHECK (char_length(trim(proposed_name)) BETWEEN 2 AND 180),
  country_code text NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  city text,
  domain text,
  evidence_media_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'duplicate', 'cancelled')),
  matched_institution_id uuid REFERENCES public.institutions(id) ON DELETE SET NULL,
  review_notes text,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX institution_requests_one_pending_per_name
ON public.institution_requests (
  requester_id,
  lower(trim(proposed_name)),
  country_code
)
WHERE status = 'pending';

CREATE TABLE public.faculties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 160),
  code text,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (institution_id, name),
  UNIQUE (id, institution_id)
);

CREATE TABLE public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  faculty_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 160),
  code text,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT departments_faculty_scope_fkey
    FOREIGN KEY (faculty_id, institution_id)
    REFERENCES public.faculties(id, institution_id)
    ON DELETE CASCADE,
  UNIQUE (institution_id, faculty_id, name),
  UNIQUE (id, institution_id),
  UNIQUE (id, institution_id, faculty_id)
);

CREATE TABLE public.programmes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  faculty_id uuid NOT NULL,
  department_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 180),
  code text,
  award_type text,
  duration_years smallint CHECK (duration_years BETWEEN 1 AND 12),
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT programmes_department_scope_fkey
    FOREIGN KEY (department_id, institution_id, faculty_id)
    REFERENCES public.departments(id, institution_id, faculty_id)
    ON DELETE CASCADE,
  UNIQUE (institution_id, department_id, name),
  UNIQUE (id, institution_id)
);

CREATE TABLE public.levels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  programme_id uuid NOT NULL,
  name text NOT NULL,
  ordinal smallint NOT NULL CHECK (ordinal BETWEEN 1 AND 20),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT levels_programme_scope_fkey
    FOREIGN KEY (programme_id, institution_id)
    REFERENCES public.programmes(id, institution_id)
    ON DELETE CASCADE,
  UNIQUE (programme_id, ordinal),
  UNIQUE (id, institution_id, programme_id)
);

CREATE TABLE public.academic_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  name text NOT NULL,
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  status text NOT NULL DEFAULT 'planned'
    CHECK (status IN ('planned', 'active', 'completed', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_on > starts_on),
  UNIQUE (institution_id, name),
  UNIQUE (id, institution_id)
);

CREATE TABLE public.semesters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  academic_session_id uuid NOT NULL,
  name text NOT NULL,
  ordinal smallint NOT NULL CHECK (ordinal BETWEEN 1 AND 6),
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  status text NOT NULL DEFAULT 'planned'
    CHECK (status IN ('planned', 'active', 'completed', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT semesters_session_scope_fkey
    FOREIGN KEY (academic_session_id, institution_id)
    REFERENCES public.academic_sessions(id, institution_id)
    ON DELETE CASCADE,
  CHECK (ends_on > starts_on),
  UNIQUE (academic_session_id, ordinal),
  UNIQUE (id, institution_id, academic_session_id)
);
