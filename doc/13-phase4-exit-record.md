# Phase 4 Exit Record — Institution and Academic Hierarchy

Date: 2026-08-16

## Delivered

- Verified institution directory and search.
- User institution requests with server-side normalization, duplicate matching,
  optional domain/city, and evidence ownership validation.
- Studly super-admin request review with separate approval and initial-admin grant.
- Faculty, department, programme, level, academic-session, and semester management.
- Composite foreign keys prevent cross-institution hierarchy combinations.
- Profile affiliations now carry optional faculty, department, programme, level,
  session, and semester scope.
- Institution affiliation review grants only the corresponding verified
  student/lecturer role.
- Institution and faculty administrators can grant narrower faculty/department
  administrator assignments through a validated transactional API.
- Added institution browsing/request screens, academic administrator navigation,
  hierarchy management, affiliation review, and scoped-administrator UI.

## Migration

- `20260816201930_phase4_hierarchy_operations.sql`

The local migration version matches the live Supabase migration ledger, and
TypeScript database types were regenerated after deployment.

## Security verification

- A valid institution administrator was denied a faculty insert into another
  institution.
- A request matching an existing normalized institution was asserted to become
  `duplicate` with a non-null matched institution.
- Direct scoped role insertion was narrowed so student and lecturer roles can only
  be created through verified affiliation review.
- New privileged implementations are in the non-exposed `private` schema with
  `SECURITY INVOKER` public wrappers.
- Supabase security advisors reported no new Phase 4 function warning.

## Exit decision

Duplicate prevention and cross-institution denial are verified. Phase 4 is complete;
student onboarding can now bind to authoritative hierarchy rows in Phase 5.
