# Phase 11 Exit Record — Results, CGPA and Academic Journey

Date: 2026-08-17

## Delivered

- Grading scales with seeded system 5.0 and 4.0 scales, continuous band validation, and
  `lookup_grade` / `weighted_gpa` helpers.
- Semester result sets and course items with explicit `source_type` and
  `verification_status` (`student_entered`/`unverified` vs `institution_verified`/`verified`).
- Academic progressions and milestones scoped to verified student affiliations.
- Immutable owner-only `result_reports` snapshots via `create_result_report`.
- Mobile results hub: weighted CGPA summary, semester list, create/edit/delete student-entered
  results, journey (progression + milestones), and report snapshots.
- Academic admin surface to publish institution-verified result sets for a target student.
- Client GPA preview/tests (`npm run test:gpa`) aligned with scale band logic.

## Live migrations

- `20260817113807_phase11_results_cgpa_journey`
- `20260817113954_phase11_results_cgpa_journey_rpcs_rls`

## Security verification

- RLS enabled on `grading_scales`, `grading_scale_bands`, `result_sets`, `result_items`,
  `academic_progressions`, `academic_milestones`, and `result_reports`.
- Direct table writes revoked; student and admin mutations use SECURITY INVOKER public RPCs
  over private SECURITY DEFINER helpers with explicit authenticated grants.
- `can_administer_result_scope` gates institution-verified publishing; students may only
  mutate their own unverified records.
- Result report rows are immutable (trigger rejects UPDATE/DELETE).
- Separate from social moderation: result reports are not stored in the social `reports` table.

## Exit decision

Phase 11 schema is live, mobile surfaces compile against regenerated types, duplicate
partial UI files from the failed mobile subagent were reconciled, and student-entered vs
institution-verified labeling is enforced in UI and RPC constraints. Phase 11 is complete.
