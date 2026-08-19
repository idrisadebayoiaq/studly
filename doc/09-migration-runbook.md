# Existing-App Migration Runbook

This runbook protects working auth/data while changing product direction.

## Current facts

- connected project contains live users and media
- exact audit snapshot: 5 profiles, 5 schools, 5 posts, 5 post media,
  1 conversation, 8 media assets, 7 notifications and 6 push tokens
- academic personal tables were empty at audit time
- remote migration history contains roughly 37 entries
- local folder contains 17 files
- local initial schema is empty except comments
- local filename ordering does not reproduce remote application order

Counts must be rechecked at execution time.

## Non-negotiable safety rules

1. No destructive migration directly against production first.
2. Preserve `auth.users` IDs.
3. Take and verify backup/restore before cleanup.
4. Build replacement reads/writes before freezing old ones.
5. Provider media deletion must be idempotent and auditable.
6. Do not mark migration complete until clean replay and rollback are tested.

## Stage A — Establish source of truth

1. Initialize/protect Git repository if not already present.
2. Secret scan; rotate any historically exposed privileged credentials.
3. Record Supabase CLI version and use versioned docs.
4. Capture:
   - schema-only dump
   - migration history
   - functions/triggers/policies/grants
   - Storage buckets/policies
   - Edge Function deployment/settings
   - cron/realtime publication
5. Create a staging branch/project from production.
6. Reconcile live objects into a clean local baseline.
7. Add `supabase/config.toml` and a documented seed policy.
8. Verify reset/replay in disposable environment.
9. Generate TypeScript `Database` types.

Never “repair” migration history without a reviewed mapping of live version to
local object state.

## Stage B — Immediate security patch

Before feature expansion:

- bind chat RPC actors to `auth.uid()`
- internalize/authorize push dispatch
- require owned media asset for Cloudinary destroy
- restrict profile base-table reads
- privatize/restrict chat/community media
- authenticate reminder processing
- revoke helper/trigger RPC execution
- enable leaked-password protection where available

Deploy in staging, run adversarial tests, then production with rollback scripts.

## Stage C — Add new academic model

Use additive migrations:

1. institutions and requests
2. faculty/department/programme/level/session/semester
3. affiliations and role assignments
4. course catalog/offerings/enrollments/assignments
5. timetable events/schedule changes
6. scoped announcements/community/chat links
7. results/finance/sharing

Backfill:

- deduplicate current schools into institutions
- map profiles to affiliations
- preserve unresolved free-text values in migration metadata/queue
- preserve existing admin assignment as platform admin

Do not drop legacy profile fields until the new client no longer reads them.

## Stage D — Dual-read/dual-write transition

Prefer controlled compatibility views/services over permanent dual write.

Sequence per domain:

1. add new schema
2. backfill
3. deploy new service read
4. verify parity
5. switch write
6. freeze legacy write
7. monitor
8. remove legacy read
9. drop later

Use feature flags for navigation and write freeze.

## Stage E — Social data retirement

Default plan: soft archive, then purge after an approved retention window.

1. Disable creation/engagement/status.
2. Record final row/reference counts.
3. Export social rows to encrypted restricted archive if policy requires.
4. Update old notifications to a safe “content unavailable” behavior.
5. Identify all media referenced by retained profile/academic/private entities.
6. Delete social-only Cloudinary/Supabase objects.
7. Mark/remove corresponding `media_assets`.
8. remove client routes/services/dependencies.
9. remove Edge Functions/cron/policies/triggers.
10. drop social tables and buckets.

Do not delete shared profile media because it appeared in social content.

## Stage F — Account and storage lifecycle

Update export/delete to include every new domain:

- affiliations/roles
- planner/study
- courses/enrollments
- results/shares
- finance/receipts
- messages/discussions
- notifications/preferences
- private metadata/files
- media assets

Account deletion must revoke sessions/tokens and complete provider deletion or
record retryable cleanup work.

## Rollback

Every migration release includes:

- schema rollback feasibility (or forward-fix plan)
- feature flag to restore previous client reads
- backfill checkpoint
- counts/checksums before and after
- known irreversible actions

Provider media deletion is irreversible; only execute after archive/retention
approval.

## Required verification commands/processes

Use current tool versions discovered with `--help`; do not guess commands.

- local/staging reset and migration replay
- migration list parity
- generated type diff
- schema diff reviewed
- security/performance advisors
- RLS integration suite
- Edge Function tests
- storage object/reference reconciliation
- TypeScript, Expo Doctor and platform export

## Migration sign-off template

- migration name/version
- owner/reviewer
- affected tables/functions/policies/buckets
- estimated rows and lock behavior
- backfill duration
- backup identifier/restore test
- pre/post counts
- RLS tests
- rollback/forward-fix
- app version/feature flag
- observability checks
- approval
