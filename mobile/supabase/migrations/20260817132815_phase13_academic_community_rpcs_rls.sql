-- Phase 13: academic community authorization, RPCs, and read-only RLS.

CREATE OR REPLACE FUNCTION private.can_access_academic_space_scope(
  p_scope_type text,
  p_institution_id uuid,
  p_faculty_id uuid,
  p_department_id uuid,
  p_programme_id uuid,
  p_course_offering_id uuid,
  p_user_id uuid DEFAULT auth.uid()
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
  SELECT p_user_id IS NOT NULL AND (
    public.is_studly_super_admin()
    OR (
      p_scope_type = 'course'
      AND private.can_access_course_offering(p_course_offering_id, p_user_id)
    )
    OR EXISTS (
      SELECT 1
      FROM public.profile_affiliations pa
      WHERE pa.user_id = p_user_id
        AND pa.institution_id = p_institution_id
        AND pa.status = 'verified'
        AND (pa.valid_to IS NULL OR pa.valid_to >= current_date)
        AND (
          p_scope_type = 'institution'
          OR (p_scope_type = 'faculty' AND pa.faculty_id = p_faculty_id)
          OR (p_scope_type = 'department' AND pa.department_id = p_department_id)
          OR (p_scope_type = 'programme' AND pa.programme_id = p_programme_id)
        )
    )
    OR public.has_academic_role(
      ARRAY['institution_admin', 'faculty_admin', 'department_admin', 'lecturer'],
      p_institution_id,
      p_faculty_id,
      p_department_id,
      p_programme_id,
      p_course_offering_id
    )
  );
$$;

CREATE OR REPLACE FUNCTION private.is_academic_space_member(
  p_space_id uuid,
  p_user_id uuid DEFAULT auth.uid()
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
  SELECT p_user_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.academic_space_memberships m
    WHERE m.academic_space_id = p_space_id
      AND m.user_id = p_user_id
  );
$$;

CREATE OR REPLACE FUNCTION private.can_access_academic_space(
  p_space_id uuid,
  p_user_id uuid DEFAULT auth.uid()
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
  SELECT p_user_id IS NOT NULL AND (
    private.is_academic_space_member(p_space_id, p_user_id)
    OR EXISTS (
      SELECT 1
      FROM public.academic_spaces s
      WHERE s.id = p_space_id
        AND private.can_access_academic_space_scope(
          s.scope_type,
          s.institution_id,
          s.faculty_id,
          s.department_id,
          s.programme_id,
          s.course_offering_id,
          p_user_id
        )
    )
  );
$$;

CREATE OR REPLACE FUNCTION private.users_are_blocked(
  p_user_a uuid,
  p_user_b uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
  SELECT p_user_a IS NOT NULL
    AND p_user_b IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.blocked_users bu
      WHERE (bu.blocker_id = p_user_a AND bu.blocked_id = p_user_b)
         OR (bu.blocker_id = p_user_b AND bu.blocked_id = p_user_a)
    );
$$;

CREATE OR REPLACE FUNCTION private.ensure_course_academic_space(
  p_course_offering_id uuid
)
RETURNS public.academic_spaces
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_offering public.course_offerings;
  v_result public.academic_spaces;
BEGIN
  SELECT *
  INTO v_offering
  FROM public.course_offerings
  WHERE id = p_course_offering_id;

  IF v_offering.id IS NULL THEN
    RAISE EXCEPTION 'Course offering not found';
  END IF;

  SELECT *
  INTO v_result
  FROM public.academic_spaces s
  WHERE s.scope_type = 'course'
    AND s.course_offering_id = p_course_offering_id
    AND s.is_official = true
  LIMIT 1;

  IF v_result.id IS NOT NULL THEN
    RETURN v_result;
  END IF;

  INSERT INTO public.academic_spaces (
    institution_id,
    scope_type,
    scope_id,
    faculty_id,
    department_id,
    programme_id,
    course_offering_id,
    name,
    description,
    created_by,
    is_official,
    is_open
  )
  SELECT
    co.institution_id,
    'course',
    co.id,
    co.faculty_id,
    co.department_id,
    co.programme_id,
    co.id,
    trim(ac.code) || ' · ' || trim(co.section),
    'Official course discussion space',
    auth.uid(),
    true,
    true
  FROM public.course_offerings co
  JOIN public.academic_courses ac ON ac.id = co.academic_course_id
  WHERE co.id = p_course_offering_id
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION private.join_academic_space(
  p_academic_space_id uuid
)
RETURNS public.academic_space_memberships
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_space public.academic_spaces;
  v_result public.academic_space_memberships;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT *
  INTO v_space
  FROM public.academic_spaces
  WHERE id = p_academic_space_id;

  IF v_space.id IS NULL THEN
    RAISE EXCEPTION 'Academic space not found';
  END IF;

  IF NOT v_space.is_open THEN
    RAISE EXCEPTION 'Academic space is not open for self-join';
  END IF;

  IF NOT private.can_access_academic_space_scope(
    v_space.scope_type,
    v_space.institution_id,
    v_space.faculty_id,
    v_space.department_id,
    v_space.programme_id,
    v_space.course_offering_id,
    auth.uid()
  ) THEN
    RAISE EXCEPTION 'Academic space is outside your verified scope';
  END IF;

  INSERT INTO public.academic_space_memberships (
    academic_space_id,
    user_id,
    role
  )
  VALUES (p_academic_space_id, auth.uid(), 'member')
  ON CONFLICT (academic_space_id, user_id) DO UPDATE
  SET role = public.academic_space_memberships.role
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION private.create_academic_discussion(
  p_academic_space_id uuid,
  p_title text,
  p_body text
)
RETURNS public.academic_discussions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_result public.academic_discussions;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NOT private.can_access_academic_space(p_academic_space_id, auth.uid()) THEN
    RAISE EXCEPTION 'Academic space is unavailable';
  END IF;

  IF NOT private.is_academic_space_member(p_academic_space_id, auth.uid()) THEN
    PERFORM private.join_academic_space(p_academic_space_id);
  END IF;

  INSERT INTO public.academic_discussions (
    academic_space_id,
    author_id,
    title,
    body
  )
  VALUES (
    p_academic_space_id,
    auth.uid(),
    trim(p_title),
    trim(p_body)
  )
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION private.get_my_academic_spaces()
RETURNS TABLE (
  id uuid,
  institution_id uuid,
  scope_type text,
  scope_id uuid,
  faculty_id uuid,
  department_id uuid,
  programme_id uuid,
  course_offering_id uuid,
  name text,
  description text,
  created_by uuid,
  is_official boolean,
  is_open boolean,
  created_at timestamptz,
  updated_at timestamptz,
  member_count bigint,
  membership_role text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
  SELECT
    s.id,
    s.institution_id,
    s.scope_type,
    s.scope_id,
    s.faculty_id,
    s.department_id,
    s.programme_id,
    s.course_offering_id,
    s.name,
    s.description,
    s.created_by,
    s.is_official,
    s.is_open,
    s.created_at,
    s.updated_at,
    (
      SELECT count(*)
      FROM public.academic_space_memberships m2
      WHERE m2.academic_space_id = s.id
    ) AS member_count,
    m.role AS membership_role
  FROM public.academic_spaces s
  LEFT JOIN public.academic_space_memberships m
    ON m.academic_space_id = s.id
   AND m.user_id = auth.uid()
  WHERE private.can_access_academic_space(s.id, auth.uid())
  ORDER BY s.is_official DESC, s.updated_at DESC, s.name;
$$;

CREATE OR REPLACE FUNCTION private.get_or_create_course_conversation(
  p_course_offering_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_space public.academic_spaces;
  v_conv_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NOT private.can_access_course_offering(p_course_offering_id, auth.uid()) THEN
    RAISE EXCEPTION 'Course offering is unavailable';
  END IF;

  v_space := private.ensure_course_academic_space(p_course_offering_id);
  PERFORM private.join_academic_space(v_space.id);

  SELECT c.id
  INTO v_conv_id
  FROM public.conversations c
  WHERE c.context_type = 'course'
    AND c.course_offering_id = p_course_offering_id
  LIMIT 1;

  IF v_conv_id IS NOT NULL THEN
    INSERT INTO public.conversation_members (conversation_id, user_id, role)
    VALUES (v_conv_id, auth.uid(), 'member')
    ON CONFLICT (conversation_id, user_id) DO NOTHING;
    RETURN v_conv_id;
  END IF;

  INSERT INTO public.conversations (
    type,
    title,
    created_by,
    context_type,
    course_offering_id
  )
  SELECT
    'group',
    s.name,
    auth.uid(),
    'course',
    p_course_offering_id
  FROM public.academic_spaces s
  WHERE s.id = v_space.id
  RETURNING id INTO v_conv_id;

  INSERT INTO public.conversation_members (conversation_id, user_id, role)
  VALUES (v_conv_id, auth.uid(), 'admin')
  ON CONFLICT (conversation_id, user_id) DO NOTHING;

  RETURN v_conv_id;
END;
$$;

-- Public wrappers
CREATE OR REPLACE FUNCTION public.join_academic_space(p_academic_space_id uuid)
RETURNS public.academic_space_memberships
LANGUAGE sql SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$ SELECT private.join_academic_space(p_academic_space_id); $$;

CREATE OR REPLACE FUNCTION public.create_academic_discussion(
  p_academic_space_id uuid,
  p_title text,
  p_body text
)
RETURNS public.academic_discussions
LANGUAGE sql SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$ SELECT private.create_academic_discussion(p_academic_space_id, p_title, p_body); $$;

CREATE OR REPLACE FUNCTION public.get_my_academic_spaces()
RETURNS SETOF jsonb
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT to_jsonb(s)
  FROM private.get_my_academic_spaces() s;
$$;

CREATE OR REPLACE FUNCTION public.get_or_create_course_conversation(p_course_offering_id uuid)
RETURNS uuid
LANGUAGE sql SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$ SELECT private.get_or_create_course_conversation(p_course_offering_id); $$;

-- RLS
ALTER TABLE public.academic_spaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_space_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_discussions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.academic_spaces,
  public.academic_space_memberships,
  public.academic_discussions
FROM anon, authenticated;

GRANT SELECT ON TABLE
  public.academic_spaces,
  public.academic_space_memberships,
  public.academic_discussions
TO authenticated;

CREATE POLICY academic_spaces_scoped_select
ON public.academic_spaces FOR SELECT TO authenticated
USING (private.can_access_academic_space(id));

CREATE POLICY academic_space_memberships_scoped_select
ON public.academic_space_memberships FOR SELECT TO authenticated
USING (private.can_access_academic_space(academic_space_id));

CREATE POLICY academic_discussions_scoped_select
ON public.academic_discussions FOR SELECT TO authenticated
USING (private.can_access_academic_space(academic_space_id));

-- Function grants
REVOKE ALL ON FUNCTION private.can_access_academic_space_scope(
  text, uuid, uuid, uuid, uuid, uuid, uuid
) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.is_academic_space_member(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.can_access_academic_space(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.users_are_blocked(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.ensure_course_academic_space(uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.join_academic_space(uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.create_academic_discussion(uuid, text, text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.get_my_academic_spaces()
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.get_or_create_course_conversation(uuid)
  FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.ensure_course_academic_space(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.join_academic_space(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.create_academic_discussion(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.get_my_academic_spaces() TO authenticated;
GRANT EXECUTE ON FUNCTION private.get_or_create_course_conversation(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.join_academic_space(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_academic_discussion(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_academic_spaces() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_or_create_course_conversation(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.join_academic_space(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_academic_discussion(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_academic_spaces() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_or_create_course_conversation(uuid) TO authenticated;
