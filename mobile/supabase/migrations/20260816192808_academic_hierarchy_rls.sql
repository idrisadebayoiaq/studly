-- Academic hierarchy RLS and audit triggers.

ALTER TABLE public.institutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institution_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faculties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.programmes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.semesters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_offerings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_affiliations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY institutions_read
ON public.institutions FOR SELECT TO authenticated
USING (
  status = 'active'
  OR created_by = auth.uid()
  OR public.has_academic_role(
    ARRAY['institution_admin'],
    id
  )
);

CREATE POLICY institutions_admin_all
ON public.institutions FOR ALL TO authenticated
USING (public.is_studly_super_admin())
WITH CHECK (public.is_studly_super_admin());

CREATE POLICY institution_requests_own_insert
ON public.institution_requests FOR INSERT TO authenticated
WITH CHECK (
  requester_id = auth.uid()
  AND status = 'pending'
  AND reviewed_by IS NULL
  AND reviewed_at IS NULL
);

CREATE POLICY institution_requests_read
ON public.institution_requests FOR SELECT TO authenticated
USING (
  requester_id = auth.uid()
  OR public.is_studly_super_admin()
);

CREATE POLICY institution_requests_own_cancel
ON public.institution_requests FOR UPDATE TO authenticated
USING (requester_id = auth.uid() AND status = 'pending')
WITH CHECK (
  requester_id = auth.uid()
  AND status = 'cancelled'
  AND reviewed_by IS NULL
  AND reviewed_at IS NULL
);

CREATE POLICY institution_requests_admin_update
ON public.institution_requests FOR UPDATE TO authenticated
USING (public.is_studly_super_admin())
WITH CHECK (public.is_studly_super_admin());

CREATE POLICY faculties_read
ON public.faculties FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.institutions i
    WHERE i.id = institution_id AND i.status = 'active'
  )
);

CREATE POLICY faculties_admin_write
ON public.faculties FOR ALL TO authenticated
USING (
  public.has_academic_role(ARRAY['institution_admin'], institution_id)
)
WITH CHECK (
  public.has_academic_role(ARRAY['institution_admin'], institution_id)
);

CREATE POLICY departments_read
ON public.departments FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.institutions i
    WHERE i.id = institution_id AND i.status = 'active'
  )
);

CREATE POLICY departments_admin_write
ON public.departments FOR ALL TO authenticated
USING (
  public.has_academic_role(
    ARRAY['institution_admin', 'faculty_admin'],
    institution_id,
    faculty_id
  )
)
WITH CHECK (
  public.has_academic_role(
    ARRAY['institution_admin', 'faculty_admin'],
    institution_id,
    faculty_id
  )
);

CREATE POLICY programmes_read
ON public.programmes FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.institutions i
    WHERE i.id = institution_id AND i.status = 'active'
  )
);

CREATE POLICY programmes_admin_write
ON public.programmes FOR ALL TO authenticated
USING (
  public.has_academic_role(
    ARRAY['institution_admin', 'faculty_admin', 'department_admin'],
    institution_id,
    faculty_id,
    department_id
  )
)
WITH CHECK (
  public.has_academic_role(
    ARRAY['institution_admin', 'faculty_admin', 'department_admin'],
    institution_id,
    faculty_id,
    department_id
  )
);

CREATE POLICY levels_read
ON public.levels FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.institutions i
    WHERE i.id = institution_id AND i.status = 'active'
  )
);

CREATE POLICY levels_admin_write
ON public.levels FOR ALL TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.programmes p
    WHERE p.id = programme_id
      AND public.has_academic_role(
        ARRAY['institution_admin', 'faculty_admin', 'department_admin'],
        institution_id,
        p.faculty_id,
        p.department_id,
        programme_id
      )
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.programmes p
    WHERE p.id = programme_id
      AND public.has_academic_role(
        ARRAY['institution_admin', 'faculty_admin', 'department_admin'],
        institution_id,
        p.faculty_id,
        p.department_id,
        programme_id
      )
  )
);

CREATE POLICY academic_sessions_read
ON public.academic_sessions FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.institutions i
    WHERE i.id = institution_id AND i.status = 'active'
  )
);

CREATE POLICY academic_sessions_admin_write
ON public.academic_sessions FOR ALL TO authenticated
USING (
  public.has_academic_role(ARRAY['institution_admin'], institution_id)
)
WITH CHECK (
  public.has_academic_role(ARRAY['institution_admin'], institution_id)
);

CREATE POLICY semesters_read
ON public.semesters FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.institutions i
    WHERE i.id = institution_id AND i.status = 'active'
  )
);

CREATE POLICY semesters_admin_write
ON public.semesters FOR ALL TO authenticated
USING (
  public.has_academic_role(ARRAY['institution_admin'], institution_id)
)
WITH CHECK (
  public.has_academic_role(ARRAY['institution_admin'], institution_id)
);

CREATE POLICY academic_courses_read
ON public.academic_courses FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.institutions i
    WHERE i.id = institution_id AND i.status = 'active'
  )
);

CREATE POLICY academic_courses_admin_write
ON public.academic_courses FOR ALL TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.departments d
    WHERE d.id = department_id
      AND public.has_academic_role(
        ARRAY['institution_admin', 'department_admin'],
        institution_id,
        d.faculty_id,
        department_id
      )
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.departments d
    WHERE d.id = department_id
      AND public.has_academic_role(
        ARRAY['institution_admin', 'department_admin'],
        institution_id,
        d.faculty_id,
        department_id
      )
  )
);

CREATE POLICY course_offerings_read
ON public.course_offerings FOR SELECT TO authenticated
USING (
  status <> 'draft'
  OR EXISTS (
    SELECT 1
    FROM public.programmes p
    WHERE p.id = programme_id
      AND public.has_academic_role(
        ARRAY[
          'institution_admin',
          'faculty_admin',
          'department_admin',
          'lecturer',
          'course_representative'
        ],
        institution_id,
        p.faculty_id,
        p.department_id,
        programme_id,
        id
      )
  )
);

CREATE POLICY course_offerings_admin_write
ON public.course_offerings FOR ALL TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.programmes p
    WHERE p.id = programme_id
      AND public.has_academic_role(
        ARRAY['institution_admin', 'department_admin'],
        institution_id,
        p.faculty_id,
        p.department_id,
        programme_id,
        id
      )
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.programmes p
    WHERE p.id = programme_id
      AND public.has_academic_role(
        ARRAY['institution_admin', 'department_admin'],
        institution_id,
        p.faculty_id,
        p.department_id,
        programme_id,
        id
      )
  )
);

CREATE POLICY profile_affiliations_own_read
ON public.profile_affiliations FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  OR public.has_academic_role(
    ARRAY['institution_admin'],
    institution_id
  )
);

CREATE POLICY profile_affiliations_own_request
ON public.profile_affiliations FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND status = 'pending'
  AND verified_by IS NULL
  AND verified_at IS NULL
);

CREATE POLICY profile_affiliations_admin_update
ON public.profile_affiliations FOR UPDATE TO authenticated
USING (
  public.has_academic_role(
    ARRAY['institution_admin'],
    institution_id
  )
)
WITH CHECK (
  public.has_academic_role(
    ARRAY['institution_admin'],
    institution_id
  )
);

CREATE POLICY role_assignments_read
ON public.role_assignments FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  OR public.is_studly_super_admin()
  OR public.has_academic_role(
    ARRAY['institution_admin', 'faculty_admin', 'department_admin'],
    institution_id,
    faculty_id,
    department_id,
    programme_id,
    course_offering_id
  )
);

CREATE POLICY role_assignments_super_admin_write
ON public.role_assignments FOR ALL TO authenticated
USING (public.is_studly_super_admin())
WITH CHECK (public.is_studly_super_admin());

CREATE POLICY role_assignments_scoped_insert
ON public.role_assignments FOR INSERT TO authenticated
WITH CHECK (
  role NOT IN ('studly_super_admin', 'institution_admin')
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

CREATE POLICY role_assignments_scoped_update
ON public.role_assignments FOR UPDATE TO authenticated
USING (
  role NOT IN ('studly_super_admin', 'institution_admin')
  AND public.has_academic_role(
    ARRAY['institution_admin', 'faculty_admin', 'department_admin'],
    institution_id,
    faculty_id,
    department_id,
    programme_id,
    course_offering_id
  )
)
WITH CHECK (
  role NOT IN ('studly_super_admin', 'institution_admin')
  AND public.has_academic_role(
    ARRAY['institution_admin', 'faculty_admin', 'department_admin'],
    institution_id,
    faculty_id,
    department_id,
    programme_id,
    course_offering_id
  )
);

CREATE OR REPLACE FUNCTION public.audit_role_assignment_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.audit_logs (
    admin_id,
    action,
    target_type,
    target_id,
    metadata
  )
  VALUES (
    COALESCE(
      auth.uid(),
      CASE WHEN TG_OP <> 'DELETE' THEN NEW.granted_by END,
      CASE WHEN TG_OP <> 'INSERT' THEN OLD.granted_by END,
      CASE WHEN TG_OP <> 'DELETE' THEN NEW.user_id END,
      OLD.user_id
    ),
    CASE
      WHEN TG_OP = 'INSERT' THEN 'role_assignment_created'
      WHEN TG_OP = 'UPDATE' THEN 'role_assignment_updated'
      ELSE 'role_assignment_deleted'
    END,
    'role_assignment',
    COALESCE(NEW.id, OLD.id),
    jsonb_build_object(
      'user_id', COALESCE(NEW.user_id, OLD.user_id),
      'role', COALESCE(NEW.role, OLD.role),
      'institution_id', COALESCE(NEW.institution_id, OLD.institution_id),
      'old_status', CASE WHEN TG_OP <> 'INSERT' THEN OLD.status END,
      'new_status', CASE WHEN TG_OP <> 'DELETE' THEN NEW.status END
    )
  );
  RETURN COALESCE(NEW, OLD);
END;
$$;

REVOKE ALL ON FUNCTION public.audit_role_assignment_change() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER role_assignments_audit_trg
AFTER INSERT OR UPDATE OR DELETE ON public.role_assignments
FOR EACH ROW EXECUTE FUNCTION public.audit_role_assignment_change();

-- Reuse the existing timestamp trigger where available.
CREATE TRIGGER institutions_updated_at
BEFORE UPDATE ON public.institutions
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER institution_requests_updated_at
BEFORE UPDATE ON public.institution_requests
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER faculties_updated_at
BEFORE UPDATE ON public.faculties
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER departments_updated_at
BEFORE UPDATE ON public.departments
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER programmes_updated_at
BEFORE UPDATE ON public.programmes
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER levels_updated_at
BEFORE UPDATE ON public.levels
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER academic_sessions_updated_at
BEFORE UPDATE ON public.academic_sessions
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER semesters_updated_at
BEFORE UPDATE ON public.semesters
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER academic_courses_updated_at
BEFORE UPDATE ON public.academic_courses
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER course_offerings_updated_at
BEFORE UPDATE ON public.course_offerings
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER profile_affiliations_updated_at
BEFORE UPDATE ON public.profile_affiliations
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER role_assignments_updated_at
BEFORE UPDATE ON public.role_assignments
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
