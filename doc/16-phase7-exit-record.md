# Phase 7 Exit Record — Courses and Enrollment

Date: 2026-08-16

## Delivered

- Institution-scoped academic course catalog and semester course offerings.
- Verified programme/level catalog visibility; out-of-scope offerings are hidden by RLS.
- Course enrollment lifecycle: open enrollment, approval request, join code, rejection,
  removal, and capacity enforcement.
- Join codes are random, stored only as SHA-256 hashes, expire, support use limits, and
  are returned in plaintext only once when created.
- Course team assignments for lecturer, teaching assistant, and course representative,
  restricted to verified affiliations in the offering institution.
- Course materials use private Supabase Storage assets and short-lived signed links.
- Official course meeting schedule with timezone and recurrence date bounds.
- Student experience:
  - My Courses and scoped catalog
  - join-code redemption
  - enrollment request/status
  - course detail, schedule, materials, and course team
- Academic administration:
  - create catalog courses and scoped offerings
  - configure enrollment policy and capacity
  - issue join codes
  - review enrollment requests
  - assign course staff
  - publish private materials
  - publish official meeting times

## Live migrations

- `20260816212133_phase7_courses_enrollment`
- `20260816212807_phase7_course_performance`
- `20260816213727_phase7_enrollment_hardening` (join-policy gates, capacity locks, lifecycle RPCs)

## Security verification

- RLS is enabled on all five new course-delivery tables.
- Anonymous access is denied.
- Clients cannot insert or update enrollment records directly.
- Enrollment, join-code redemption, approval, staff assignment, withdraw, revoke,
  end-staff, and admin enroll use authenticated, server-authoritative RPCs.
- Join-code create/redeem require `join_policy = 'code'`.
- Capacity checks lock the offering row before counting enrolled students.
- Mutation helpers in `private` are not executable by clients; public wrappers are.
- Adversarial verification confirmed a student cannot resolve or read an offering outside
  their verified institution/programme/level scope.
- Identical course codes remain isolated by institution and department constraints.
- Legacy personal course creation is retired in the Courses create screen.
- Phase 7 changed files have no IDE or targeted TypeScript diagnostics.
- Expo Doctor: 21/21 checks passed.

## Exit decision

Students can discover and enroll only in correctly scoped offerings. Verified staff can
administer only authorized offerings. Phase 7 is complete.
