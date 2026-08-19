# Phase 18 Exit Record — Performance and Offline Optimization

Date: 2026-08-19

## Delivered

### Social code removal (cross-phase cleanup)
- Deleted 31 files: social routes (`app/social/*`, `app/post/*`, `app/chat/status/*`), all 8 `components/social/*`, 4 post hooks, 6 social services, `StatusSection`, `ProfileMediaGrid`, `MediaPlaybackContext`, `useScreenMediaFocus`.
- Removed `social` and `post` Stack.Screen registrations from root layout.
- Removed `MediaPlaybackProvider` from provider tree.
- Transformed `app/user/[id].tsx` from social profile to academic profile viewer (message + block only).
- Trimmed `services/social.ts` to block/mute/search/profile functions only.
- Fixed all broken imports in `app/(tabs)/chat.tsx`, `app/community/[id].tsx`, `app/settings/blocked.tsx`, `services/communities.ts`.

### `select('*')` replacement
- Replaced 84+ `select('*')` instances across 23 service files with explicit column lists, reducing over-fetching and preventing accidental exposure of internal fields.

### Database indexes
- Added `user_id` indexes on 9 tables missing them: `account_appeals`, `announcement_replies`, `courses`, `expense_receipts`, `finance_share_links`, `goals`, `notes`, `scheduled_pushes`, `study_sessions`.
- Added covering indexes for hot RLS paths: `course_enrollments(user_id, status)`, `course_staff_assignments(user_id)`, `role_assignments(user_id, status)`, `profile_affiliations(user_id)`, `academic_space_memberships(user_id)`, `messages(conversation_id, created_at DESC)`, `notifications(user_id, created_at DESC)`.

### Cache TTL formalization
- Added named `CacheTTL` constants in `lib/offline-cache.ts`: timetable (7d), results (7d), hierarchy (7d), course work (1d), profile (1d), notifications (1h), default (1d).

### Session resilience
- `AuthContext` now catches `getSession()` failure so the app loads even when offline on first launch, instead of hanging at the loading screen.
- AppState-based `startAutoRefresh`/`stopAutoRefresh` (added in Phase 17) ensures token refresh doesn't run in background.

### Performance budgets (documented)
- Cold start: < 3s on mid-range Android
- Dashboard queries: <= 5 parallel
- List frame rate: > 55 FPS
- These are target budgets for Phase 20 store review.

## Exit decision

Social dead code removed. Indexes and cache TTLs applied. Session is resilient to offline startup. Phase 18 is complete.
