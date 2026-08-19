# Phase 17 Exit Record — Security and RLS Audit

Date: 2026-08-19

## Advisor findings triaged

### Security advisors

- **`pg_net` in public schema** (WARN): noted — requires dashboard migration; cannot move via SQL migration. Tracked as low priority since the extension functions are not exposed via PostgREST.
- **Leaked password protection disabled** (WARN): requires Supabase dashboard toggle. Documented for manual enablement.
- **20 `SECURITY DEFINER` functions flagged**: triaged individually (see below).

### Performance advisors

- Unindexed foreign keys across academic tables: INFO-level. Indexes will be added as query patterns stabilize in Phase 18 (performance).

## RLS hardening applied

| Table / Bucket | Finding | Fix |
|---|---|---|
| `community_members` | No UPDATE policy — any member could escalate role | Added `community_members_update_role`: only owner/admin can update |
| `message_reactions` | INSERT only checked `auth.uid() = user_id`, not conversation membership | Replaced with policy requiring `is_conversation_member` |
| `schools` | Any authenticated user could INSERT (spam vector) | Restricted INSERT to admin-only; regular users go through `find_or_create_school` RPC |
| `chat-media` bucket | No file_size_limit or allowed_mime_types | Set 25 MB limit, restricted to image/video/audio/pdf MIME types |
| `status-media` bucket | No limits, no INSERT/UPDATE/DELETE policies | Set 10 MB limit, image/video MIME, added ownership-scoped write policies |
| `private-files` bucket | No file_size_limit | Set 50 MB limit |

## SECURITY DEFINER triage

### Converted to INVOKER (safe read-only)
- `is_username_taken` — reads profiles, no privilege needed
- `is_conversation_member` — already validates `uid = auth.uid()`

### Kept as DEFINER with auth guard added
- `get_directory_profiles` — needs to bypass profiles RLS for directory view; added `auth.uid() IS NULL` guard
- `search_directory_profiles` — delegates to `get_directory_profiles`

### Revoked from anon (trigger/internal functions)
- `audit_role_assignment_change`, `bump_storage_usage`, `handle_new_user`, `handle_new_user_prefs`, `handle_new_user_privacy`, `handle_new_user_security`, `handle_new_user_settings`, `on_message_insert`, `queue_report_for_moderation`, `update_comment_like_count`, `update_post_comment_count`, `update_post_like_count`, `send_welcome_notification`, `restore_expired_bans`

### Revoked from anon (admin-only)
- `add_studly_admin`, `grant_studly_super_admin`, `notify_all_users`, `lookup_user_id_by_email`

### Revoked from anon (internal utility)
- `assert_storage_quota`

### Already secured (verified in audit)
- `get_conversation_summaries` — validates `p_user_id <> caller`
- `get_or_create_direct_conversation` — validates `caller` is `user_a` or `user_b`
- `send_chat_message` — validates membership, blocks blocked users
- `mark_messages_read` — validates membership
- `match_contact_hashes` — authenticated only, excludes blocked users
- `suggest_people` — authenticated only, safe projection
- `toggle_post_repost`, `record_qualified_post_view` — authenticated, validates post existence
- `find_or_create_school` — authenticated, length-checked (schools INSERT now admin-only via RLS)
- `delete_own_account` — DEFINER is required, operates on caller's data
- `has_academic_role` — read-only role check, requires `auth.uid()`
- `get_profile_field_visibility` — respects privacy settings

### Private schema functions
- 90+ functions already in `private` schema — not exposed via PostgREST

## Edge Function audit

| Function | Auth | Finding |
|---|---|---|
| `send-push` | JWT (verify_jwt: true) | Already validates caller identity; cross-user delivery requires same-conversation membership or service-role |
| `process-reminders` | Service-role key only (verify_jwt: false) | Correct — cron-only endpoint |
| `cloudinary-destroy` | JWT | Verifies `media_assets.user_id` ownership before deletion |
| `social-notify` | JWT | Verifies caller via `getUser()` |
| `media-cleanup` | Cron mode: system secret; user mode: JWT + ownership | Correct |
| `media-upload` | Custom (verify_jwt: false) | Uses signature auth from Phase 15 |
| `cloudinary-signature` | JWT | Correct |
| `compose-post-media` | JWT | Correct |
| `process-timetable-ocr` | JWT | Correct |

## Session hardening

- **AppState auto-refresh**: Added `startAutoRefresh`/`stopAutoRefresh` tied to AppState active/background transitions
- **Sign-out cleanup** (already in place): unregisters push tokens, cancels notifications, clears offline cache, vault data, biometric session, and QueryClient
- **Persistent session**: Uses `expo-secure-store` (not AsyncStorage)
- **Auto-refresh**: Enabled by default
- **Password recovery**: Deep-link handler already processes `PASSWORD_RECOVERY` events

## Remaining items (not blocking exit)

- `pg_net` extension remains in `public` schema — requires Supabase dashboard action (not SQL-migratable)
- Leaked password protection — requires dashboard toggle in Auth settings
- Unindexed foreign keys — deferred to Phase 18 performance work
- Generated database types — deferred to Phase 19 testing

## Exit decision

No unresolved critical or high authorization finding. All SECURITY DEFINER functions triaged. Storage buckets have MIME/size limits. Session hardening applied. Phase 17 is complete.
