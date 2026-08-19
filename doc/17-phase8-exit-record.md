# Phase 8 Exit Record — Lecturer Experience

Date: 2026-08-16

## Delivered

- Lecturer workspace at `/lecturer` for verified lecturers/staff and academic admins.
- Dashboard lists only offerings the caller can manage (`list_my_managed_offerings`).
- Assigned-course management for lecturers/TAs:
  - enrollment request review
  - enrolled student roster
  - materials publish
  - official meeting schedule
  - controlled course notices (publish / archive)
- Staff assignment now activates an institution-scoped `lecturer` role so assigned
  teaching staff can enter the workspace after verification.
- Student course detail shows published course notices.
- Settings and Profile link into the lecturer workspace when access is present.

## Live migrations

- `20260816214242_phase8_lecturer_experience`
- `20260816215017_phase8_lecturer_affiliation_harden` (verified-affiliation manage gate; end staff on affiliation suspend/end)

## Security verification

- `course_notices` has RLS enabled; anonymous select/execute denied.
- Notice publish/archive and managed-offering listing use public SECURITY INVOKER
  wrappers over private SECURITY DEFINER helpers.
- Private notice helpers are not executable by clients.
- Lecturer offering screen refuses offerings outside `list_my_managed_offerings`.
- Management remains gated by `private.can_manage_course_offering` (active
  lecturer/TA staff assignment **and** still-verified lecturer/staff affiliation,
  or scoped academic admin).
- Suspended/ended/rejected lecturer or staff affiliation ends active teaching staff
  rows; student affiliation loss ends course-representative assignments.
- TypeScript types regenerated; Phase 8 screens have no IDE diagnostics.
- Expo Doctor: 21/21 checks passed.

## Exit decision

Verified lecturers can manage only assigned offerings, including students, materials,
schedule, and controlled notices. Phase 8 is complete.
