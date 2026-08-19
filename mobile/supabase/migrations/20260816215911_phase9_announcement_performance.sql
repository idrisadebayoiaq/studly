-- Cover Phase 9 foreign keys and common manager/audit lookups.
CREATE INDEX academic_announcements_author_idx
ON public.academic_announcements (author_id);
CREATE INDEX academic_announcements_faculty_fk_idx
ON public.academic_announcements (faculty_id, institution_id);
CREATE INDEX academic_announcements_department_fk_idx
ON public.academic_announcements (department_id, institution_id, faculty_id);
CREATE INDEX academic_announcements_programme_fk_idx
ON public.academic_announcements (programme_id, institution_id);
CREATE INDEX academic_announcements_offering_fk_idx
ON public.academic_announcements (course_offering_id, institution_id);

CREATE INDEX course_schedule_audit_institution_idx
ON public.course_schedule_change_audit (institution_id);
CREATE INDEX course_schedule_audit_meeting_idx
ON public.course_schedule_change_audit (course_meeting_id);
CREATE INDEX course_schedule_audit_announcement_idx
ON public.course_schedule_change_audit (announcement_id);
CREATE INDEX course_schedule_audit_changed_by_idx
ON public.course_schedule_change_audit (changed_by);
