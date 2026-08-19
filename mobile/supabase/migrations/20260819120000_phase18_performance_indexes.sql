-- Phase 18: missing user_id indexes and covering indexes for hot RLS paths

CREATE INDEX IF NOT EXISTS idx_account_appeals_user_id ON public.account_appeals(user_id);
CREATE INDEX IF NOT EXISTS idx_announcement_replies_user_id ON public.announcement_replies(user_id);
CREATE INDEX IF NOT EXISTS idx_courses_user_id ON public.courses(user_id);
CREATE INDEX IF NOT EXISTS idx_expense_receipts_user_id ON public.expense_receipts(user_id);
CREATE INDEX IF NOT EXISTS idx_finance_share_links_user_id ON public.finance_share_links(user_id);
CREATE INDEX IF NOT EXISTS idx_goals_user_id ON public.goals(user_id);
CREATE INDEX IF NOT EXISTS idx_notes_user_id ON public.notes(user_id);
CREATE INDEX IF NOT EXISTS idx_scheduled_pushes_user_id ON public.scheduled_pushes(user_id);
CREATE INDEX IF NOT EXISTS idx_study_sessions_user_id ON public.study_sessions(user_id);

CREATE INDEX IF NOT EXISTS idx_course_enrollments_user_status ON public.course_enrollments(user_id, status);
CREATE INDEX IF NOT EXISTS idx_course_staff_assignments_user ON public.course_staff_assignments(user_id);
CREATE INDEX IF NOT EXISTS idx_role_assignments_user_status ON public.role_assignments(user_id, status);
CREATE INDEX IF NOT EXISTS idx_profile_affiliations_user ON public.profile_affiliations(user_id);
CREATE INDEX IF NOT EXISTS idx_academic_space_memberships_user ON public.academic_space_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_conversation_created ON public.messages(conversation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON public.notifications(user_id, created_at DESC);
