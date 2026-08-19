CREATE INDEX course_enrollments_institution_idx
ON public.course_enrollments (institution_id);
CREATE INDEX course_enrollments_offering_scope_idx
ON public.course_enrollments (course_offering_id, institution_id);
CREATE INDEX course_enrollments_reviewed_by_idx
ON public.course_enrollments (reviewed_by) WHERE reviewed_by IS NOT NULL;

CREATE INDEX course_join_codes_institution_idx
ON public.course_join_codes (institution_id);
CREATE INDEX course_join_codes_offering_scope_idx
ON public.course_join_codes (course_offering_id, institution_id);
CREATE INDEX course_join_codes_created_by_idx
ON public.course_join_codes (created_by);

CREATE INDEX course_materials_institution_idx
ON public.course_materials (institution_id);
CREATE INDEX course_materials_offering_scope_idx
ON public.course_materials (course_offering_id, institution_id);
CREATE INDEX course_materials_published_by_idx
ON public.course_materials (published_by);

CREATE INDEX course_meetings_institution_idx
ON public.course_meetings (institution_id);
CREATE INDEX course_meetings_offering_scope_idx
ON public.course_meetings (course_offering_id, institution_id);
CREATE INDEX course_meetings_created_by_idx
ON public.course_meetings (created_by);

CREATE INDEX course_staff_institution_idx
ON public.course_staff_assignments (institution_id);
CREATE INDEX course_staff_offering_scope_idx
ON public.course_staff_assignments (course_offering_id, institution_id);
CREATE INDEX course_staff_user_idx
ON public.course_staff_assignments (user_id);
CREATE INDEX course_staff_assigned_by_idx
ON public.course_staff_assignments (assigned_by);

DROP POLICY course_materials_manager_write ON public.course_materials;
CREATE POLICY course_materials_manager_insert
ON public.course_materials FOR INSERT TO authenticated
WITH CHECK (
  private.can_manage_course_offering(course_offering_id)
  AND published_by = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.media_assets ma
    WHERE ma.id = media_asset_id
      AND ma.user_id = (SELECT auth.uid())
      AND ma.provider = 'supabase'
      AND ma.purpose IN ('academic', 'document')
      AND ma.status <> 'deleted'
  )
);
CREATE POLICY course_materials_manager_update
ON public.course_materials FOR UPDATE TO authenticated
USING (private.can_manage_course_offering(course_offering_id))
WITH CHECK (
  private.can_manage_course_offering(course_offering_id)
  AND published_by = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.media_assets ma
    WHERE ma.id = media_asset_id
      AND ma.user_id = (SELECT auth.uid())
      AND ma.provider = 'supabase'
      AND ma.purpose IN ('academic', 'document')
      AND ma.status <> 'deleted'
  )
);
CREATE POLICY course_materials_manager_delete
ON public.course_materials FOR DELETE TO authenticated
USING (private.can_manage_course_offering(course_offering_id));

DROP POLICY course_meetings_manager_write ON public.course_meetings;
CREATE POLICY course_meetings_manager_insert
ON public.course_meetings FOR INSERT TO authenticated
WITH CHECK (
  private.can_manage_course_offering(course_offering_id)
  AND created_by = (SELECT auth.uid())
  AND EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = timezone)
);
CREATE POLICY course_meetings_manager_update
ON public.course_meetings FOR UPDATE TO authenticated
USING (private.can_manage_course_offering(course_offering_id))
WITH CHECK (
  private.can_manage_course_offering(course_offering_id)
  AND created_by = (SELECT auth.uid())
  AND EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = timezone)
);
CREATE POLICY course_meetings_manager_delete
ON public.course_meetings FOR DELETE TO authenticated
USING (private.can_manage_course_offering(course_offering_id));
