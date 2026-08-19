# Phase 10 Exit Record — Study, Planner, Assignments and Exams

Date: 2026-08-16

## Delivered

- Planner hub with working entry points for tasks, official assignments, exams,
  notes, goals, study, revision plans, and past questions.
- Personal planner task lifecycle: list, create, detail, edit, delete, status
  toggle, overdue badge, optional enrolled offering link, offline-friendly cache.
- Official course assignments and exams, distinct from personal records:
  - `source_type = official` / `verification_status = verified` on publish
  - personal exams remain `personal` / `unverified`
  - student progress overlays via `student_assignment_state` and `student_exam_state`
- Lecturer/TA publish and archive for managed offerings, with enrolled-student
  notification fan-out.
- Resilient study timer: AsyncStorage snapshot, AppState reconcile, background
  completion recovery, optional `course_offering_id` on sessions.
- Goals retained; revision plans and past questions owner-only CRUD.
- Offline-friendly notes and timetable caches remain; assignment/exam feeds cache
  for enrolled coursework.

## Live migrations

- `20260816221853_phase10_study_planner_assignments`
- `20260816222132_phase10_study_planner_rpcs_rls`

## Security verification

- RLS enabled on official assignment/exam tables, student state, revision plans,
  and past questions.
- Anonymous SELECT on official coursework tables is denied.
- Clients cannot directly insert official assignments or exams; publication uses
  SECURITY INVOKER public wrappers over private SECURITY DEFINER helpers.
- Publish/fan-out require `can_manage_course_offering` and exact offering
  institution; recipients are enrolled students only.
- Student state upserts require active enrollment on the assignment/exam offering.
- Assignment attachment media/storage SELECT reuses assignment read authorization.
- Personal planner tables remain owner-only; offering links are optional references.

## Exit decision

No fake planner buttons remain on the Phase 10 surfaces. Official and personal
coursework are labeled distinctly. Overdue indicators, reminders (existing task/
exam scheduling), and study-timer background recovery are in place. Phase 10 is
complete.
