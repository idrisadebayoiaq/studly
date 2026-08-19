# Phase 2 Exit Record — Reproducible Database Architecture

Date: 2026-08-16  
Scope: Stage A (source of truth) + Stage B (security gate) + Stage C foundation (hierarchy + roles)

## Delivered

### Source of truth
- Restored the exact live migration ledger into `mobile/supabase/migrations/` (37 historical migrations).
- Archived the previous unreconciled local SQL under `mobile/supabase/migrations_unreconciled_20260816/`.
- Added `mobile/supabase/config.toml` and an empty intentional `mobile/supabase/seed.sql`.
- Generated and wired typed `Database` definitions in `mobile/types/database.ts` and `mobile/lib/supabase.ts`.

### Security gate (applied live)
- `20260816192546_phase2_security_gate`
  - Chat membership / summaries / send / read now bind to `auth.uid()`.
  - Base `profiles` SELECT restricted to self/admin.
  - Safe directory RPCs: `get_directory_profiles`, `search_directory_profiles`, `is_username_taken`.
  - `chat-media` bucket privatized; community media mutation limited to owner folder.
- `20260816193225_phase2_revoke_privileged_rpcs`
  - Revoked direct client execute on `notify_all_users`, `add_studly_admin`, `lookup_user_id_by_email`, `update_comment_like_count`.

### Academic hierarchy foundation (applied live)
- `20260816192641_academic_hierarchy_foundation`
- `20260816192708_academic_hierarchy_courses_roles`
- `20260816192808_academic_hierarchy_rls`

Tables added:
`institutions`, `institution_requests`, `faculties`, `departments`, `programmes`, `levels`, `academic_sessions`, `semesters`, `academic_courses`, `course_offerings`, `profile_affiliations`, `role_assignments`

Authorization helper:
`has_academic_role(...)`

### Edge Functions redeployed
- `send-push` v7 — auth required; cross-user only via service role or verified chat membership.
- `process-reminders` v5 — service-role bearer required (`verify_jwt=false` with custom auth).
- `cloudinary-destroy` v6 — requires owned `media_asset_id`; raw `public_id` destroy removed.

### Client compatibility updates
- Directory profile reads routed through `services/directory.ts`.
- Chat / social / posts / contact suggestions updated to avoid private base-profile reads.
- Cloudinary delete path requires tracked media assets.

## Verification evidence

| Check | Result |
|---|---|
| Hierarchy tables present | 11/11 |
| `chat-media` public | `false` |
| `profiles_select_self_or_admin` | present |
| Phase 2 RPCs | 4 (`get_directory_profiles`, `search_directory_profiles`, `is_username_taken`, `has_academic_role`) |
| Same institution name across countries | allowed (`NG` + `GH` demo insert/delete) |
| Generated types include new tables/RPCs | yes |

## Remaining Phase 2 / early Phase 3 notes

1. Local Docker replay was not completed in this environment (CLI is logged into a different Supabase account than the Studly project). Live ledger restore + MCP apply are the current source of truth.
2. Git is still not initialized at repo root; initialize before further destructive cleanup.
3. Advisor still flags expected authenticated SECURITY DEFINER RPCs (chat/directory/role helpers). Privileged admin broadcast/create RPCs were revoked.
4. Auth leaked-password protection remains disabled in project settings; enable in dashboard during Phase 3.
5. Social push from the client is intentionally blocked; social features are queued for removal, not repaired.

## Phase 2 exit criteria

- [x] Live schema captured and local migration folder reconciled to ledger
- [x] Generated TypeScript database types wired into client
- [x] Critical chat/push/profile/storage/Cloudinary holes closed
- [x] Additive institution hierarchy + scoped role foundation present
- [x] Verification queries pass on live project
- [ ] Clean local Docker replay (blocked by CLI account mismatch; do before Phase 4 destructive work)

## Next phase

Phase 3 — Authentication and roles:
retain identities, complete recovery/verification, affiliation/role UX gates, sign-out cleanup, student/lecturer verification states.
