# Phase 13 Exit Record — Academic Community and Social Retirement

Date: 2026-08-17

## Delivered

- Scoped academic spaces, memberships, and discussions bound to institution hierarchy and course offerings.
- Course community auto-provisioning and scoped course chat via `get_or_create_course_conversation`.
- Legacy social archive in `archive.legacy_social_snapshots` with checksum verification helper.
- Write freeze on posts, follows, friendships, saved posts, and status tables.
- Academic community mobile screens and navigation entry points from Home, Profile, and Courses.
- Community tab now redirects to academic community instead of the legacy feed.

## Live migrations

- `20260817132722_phase13_academic_community`
- `20260817132815_phase13_academic_community_rpcs_rls`
- `20260817132855_phase13_social_archive_freeze`

## Security verification

- Academic space reads require scope membership or verified affiliation/course access.
- Writes use public SECURITY INVOKER wrappers over private SECURITY DEFINER helpers.
- Cross-scope denial enforced in `private.can_access_academic_space_scope`.
- Legacy social INSERT/UPDATE/DELETE revoked from `authenticated` and blocked by triggers.
- Archive schema is service-role only; verification RPC is not exposed to clients.

## Deferred (per runbook)

- Physical drop of legacy social tables, routes, and media buckets remains for a guarded follow-up migration after archive verification in production.
- Status route files and social components remain in the repo but are no longer primary navigation surfaces.

## Exit decision

Academic community and scoped chat are live. Legacy social writes are frozen and archived. Phase 13 is complete.
