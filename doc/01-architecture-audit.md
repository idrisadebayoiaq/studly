# STUDLY Current Architecture Audit

Status: Phase 1 baseline  
Audit date: 2026-08-16  
Scope: local Expo project plus read-only inspection of the connected Supabase project

## Executive assessment

STUDLY already contains a usable academic foundation, but its navigation and
backend were expanded into a broad social ecosystem. The correct migration is
not a rewrite. Preserve authentication, academic planning, notifications,
storage abstractions, private-area security, and selected communication
infrastructure. Replace the social shell and introduce a normalized,
institution-scoped academic backend.

The most urgent technical problem is not UI: the local migration folder cannot
recreate the live database. Schema reconciliation and authorization hardening
must happen before new academic DDL.

## 1. Existing architecture

### Client

- Expo SDK 57, React Native 0.86, React 19, strict TypeScript
- Expo Router file-based routes in `mobile/app`
- TanStack Query for server state
- React Hook Form and Zod are available, but not consistently used
- SecureStore for Supabase sessions and private-area keys
- AsyncStorage for preferences and limited offline cache

Root provider order:

```text
AppErrorBoundary
  QueryClientProvider
    AuthProvider
      ThemeProvider
        ActionMessageProvider
          ConfirmDialogProvider
            MediaPlaybackProvider
              PrivateVaultProvider
                AppLockProvider
                  AuthGate
```

`AuthGate` redirects sessions, initializes push handling, displays offline
status, and enforces account suspension. It does not enforce academic onboarding
completion or role-specific routing.

### Backend

- Supabase Auth
- PostgreSQL with RLS
- Supabase Realtime for parts of chat/notifications
- Supabase Storage
- Cloudinary through signed Edge Function uploads
- Edge Functions for push, reminders, media upload/delete/cleanup, social
  notification, and post-media composition
- PostgreSQL cron currently used for expired status cleanup

## 2. Existing screens

### Working foundations to preserve

- Auth: welcome, signup, login, forgot-password
- Academic Home: next lecture, today schedule/tasks, productivity
- Courses/tasks/notes/exams/goals: real persistence, but mostly create/list
- Study timer and progress summaries
- Weekly calendar
- Timetable manual entry, CSV/ICS import, review and reminders
- Notification inbox and preferences
- Profile editing and profile-media cleanup
- App lock and hidden private area
- Private collections with separate PIN/pattern
- Platform admin moderation/account tools

### Partial or misleading surfaces

- Timetable “scan” captures an image but requires CSV entry; no OCR occurs
- Academic CRUD often lacks detail/edit/delete lifecycle
- Study timer is not resilient to process death/background suspension
- No role-based onboarding
- No student, lecturer, representative, or institutional dashboard separation
- Existing “For You” is chronological, not a recommendation engine

### Social surfaces to remove

- Reel/general feed
- General post composer and post details
- Status/stories
- Followers, friends, requests and contact discovery
- Saved/reposted/social profile grids
- Sounds and entertainment media composition

### Communication surfaces to transform

- Communities become scoped academic spaces
- Direct/group chat becomes academic communication
- Public profiles become role-specific academic profiles
- Moderation/reporting remains for academic UGC and chat

## 3. Existing database schema

The live `public` schema contains approximately 63 tables with RLS enabled.

Preserve:

- `profiles`, `user_settings`, `security_settings`
- `notifications`, `notification_preferences`, `push_tokens`,
  `scheduled_pushes`
- `media_assets`, `storage_usage`
- `private_collections`, `private_items`
- `audit_logs`, reports/moderation structures where still relevant
- existing academic personal data tables

Transform:

- `schools` into canonical `institutions`
- personal `courses` into catalog/offering/enrollment plus personal planning
- `communities` into `community_spaces` with academic scope
- `conversations` into context-bound academic chat
- admin model into scoped role assignments plus separate platform admins

Retire:

- `follows`, `friend_requests`, `friendships`
- `posts` and `post_*` social engagement tables
- `status_*`
- `sounds`, `sound_favorites`
- `feed_repost_events`, `saved_posts`

Missing core entities include faculties, departments, programmes, academic
sessions, semesters, levels, course offerings, enrollments, lecturer
assignments, scoped roles, official assignments/exams/results, announcements
targets, schedule changes, expenses, receipts, report shares and milestones.

## 4. Existing Supabase usage

Strengths:

- Session persistence uses SecureStore on native
- Most owner data has RLS
- Private bucket uses owner-prefixed paths
- Realtime subscriptions are cleaned up
- Push token and notification tables already exist

Weaknesses:

- Client is created without generated `Database` types
- Many queries use `select('*')` and manual assertions
- Several policies use broad `public` roles
- Client-provided user IDs are common
- No reproducible local schema baseline
- Some multi-step writes require server transactions

Live migration history has roughly 37 entries while only 17 local SQL files
exist. The local initial migration contains comments only. A clean replay is not
reliable and lexical ordering references tables/functions before creation.

## 5. Existing Cloudinary usage

Reusable:

- Provider router in `mobile/services/storage`
- Signed upload function
- Cloudinary destroy function
- Central `media_assets` metadata
- Transform/delivery helpers
- Media cleanup flow and profile replacement cleanup

Remove or change:

- Post/status/sound purposes after social retirement
- Public-ID-only destruction from client-facing APIs
- Client authority over moderation status/provider paths
- Trust in caller-supplied file sizes
- Post-media composition function after reel removal

## 6. Existing authentication

Keep Supabase Auth and `AuthContext`; do not replace user IDs.

Current support:

- Password signup/login
- persisted session
- biometric session restoration
- logout
- reset-email request

Required changes:

- role selection and academic onboarding after account creation
- verified password-recovery deep link and `PASSWORD_RECOVERY` handling
- query/offline/vault cache clearing on sign-out or account change
- AppState auto-refresh integration
- email verification/verification-state UX
- active-session/device management where supported
- server-authoritative role assignments

## 7. Social features to remove

Remove general social tabs/routes/components/services/hooks only after the
dependency matrix and data-retention runbook are executed. This includes feed,
general posts, engagement metrics, social discovery, friends/follows, stories,
sounds, reposts and popularity-oriented profiles.

Do not remove academic discussions, course chat, study groups, reports, blocking
or moderation needed for academic communication.

## 8. Features to preserve

- Supabase authentication identities
- Academic Home foundations
- personal planner data
- timetable manual/import/review/reminders
- study timer/progress foundation
- chat transport and message safety controls
- community membership concepts after academic scoping
- notifications and push infrastructure
- hybrid storage abstraction
- private-area encryption and hidden trigger
- account export/delete foundations
- platform administration and audit logging
- centralized UI primitives

## 9. Features requiring redesign

- Tabs and role-specific route shells
- onboarding
- profiles
- settings
- announcements
- courses and enrollment
- timetable data model
- assignments and exams (personal versus official)
- communities and chats
- notification categories
- admin permissions
- themes and visual brand

## 10. New database tables required

See `03-target-data-model.md`. Core additions:

- institutions, faculties, departments, programmes
- academic_sessions, semesters, levels
- courses, course_offerings, class_sections
- institution_memberships, academic_enrollments
- role_assignments, lecturer_assignments, representative_assignments
- course_enrollments and join invitations
- timetable_events and schedule_changes
- scoped announcements and targets
- official assignments/exams and personal planner overlays
- results/result_items/grading_scales
- expenses/receipts/funding_sources
- report_shares/sharing_permissions
- academic milestones
- moderation_events and expanded audit logs

## 11. Required migrations

1. Capture the live schema and reconcile migration history.
2. Establish a clean, reproducible baseline in a safe environment.
3. Add new hierarchy and role tables without dropping legacy data.
4. Backfill institutions and profile affiliations.
5. Add academic offerings/enrollments and migrate references.
6. Introduce server-authoritative RLS helpers.
7. Change clients to the new schema.
8. Freeze social writes.
9. Archive and then purge social records/media.
10. Drop obsolete functions, policies, buckets and tables last.

## 12. Required RLS policies

Authorization must derive actor identity from `auth.uid()` and trusted database
memberships. Policies must scope reads/writes to institution, faculty,
department, programme, or course offering as appropriate.

Required tests:

- student cannot cross institution/course offering
- representative cannot obtain lecturer powers
- lecturer can only manage assigned offerings
- department admin cannot cross departments
- faculty admin cannot cross faculties
- institution admin cannot cross institutions
- platform admin operations are explicit and audited
- private/planner/finance/result data remains owner-only unless explicitly shared

## 13. Required API/server functions

- institution request/review and search
- join-code generation/redemption
- lecturer verification
- schedule change transaction and affected-user fan-out
- announcement publication by scope
- official assignment/exam publication
- OCR job submission/result review
- secure push event dispatch
- receipt OCR and report generation
- report sharing/revocation
- upload moderation/quarantine
- account export/delete orchestration

## 14. Required screens

- role-aware onboarding
- Student, Lecturer and Representative dashboards
- institution/faculty/department/programme selectors
- My Courses, offering details and join flow
- timetable daily/weekly/calendar + OCR review
- assignments, exams, planner and study
- results/CGPA/journey
- finance/receipts/reports
- scoped announcements
- academic community/chat
- role-specific profiles/settings
- mobile administrative approvals where appropriate

## 15. Navigation changes

Student primary tabs: Home, Courses, Planner, Study, Finance.

Lecturer primary tabs: Home, Courses, Schedule, Communication, Profile.

Representative: student shell plus controlled course-management actions.

Institutional administration should primarily target a future web client; mobile
provides approvals/alerts/limited oversight.

Chat, Community, Notifications, Profile and Settings remain accessible as
secondary/global destinations.

## 16. Storage changes

- Keep Cloudinary for public/large transformable academic media
- Keep Supabase private Storage for sensitive documents
- Make chat/course-private assets private with authorization or signed delivery
- Store metadata only in PostgreSQL
- add purpose/entity bindings, quarantine and retention states
- remove post/status buckets after archive/purge
- never persist expiring signed URLs as source-of-truth

## 17. Security risks

Critical live findings:

- chat `SECURITY DEFINER` RPCs trust caller identity parameters
- authenticated clients can spoof arbitrary pushes
- Cloudinary destroy accepts arbitrary public IDs
- profile RLS exposes sensitive columns
- community/chat/status Storage access is broader than intended
- status audience is enforced client-side
- reminder endpoint lacks request authentication
- logout does not clear all user-scoped caches/keys
- vault verifier and decrypted-cache lifecycle need hardening
- leaked-password protection is disabled
- `pg_net` is installed in `public`

These must be addressed before broad user rollout, even if full Phase 17 comes
later.

## 18. Recommended implementation order

Follow `08-phase-implementation-plan.md`. Immediate sequence:

1. Complete and approve Phase 1 documentation.
2. Reconcile database history and close critical authorization holes.
3. Add role and institution foundations.
4. Build academic navigation/onboarding.
5. Migrate preserved capabilities.
6. Freeze/archive/remove social capabilities.
7. Complete product phases and production gates.

## Phase 1 conclusion

The existing application should be evolved, not discarded. Its strongest assets
are authentication, private-area security concepts, academic planner
foundations, notification infrastructure, and hybrid media services. Its
largest liabilities are migration drift, exposed privileged operations, and a
social-first information architecture that conflicts with the new product.
