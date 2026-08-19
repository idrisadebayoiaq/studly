# Quality and Release Gates

Current code typechecks, but production quality requires repeatable evidence.

## Current gaps

- no test files or test runner
- no lint/format/typecheck scripts
- no CI workflows
- no generated Supabase database types
- sparse accessibility metadata
- no crash reporting/structured observability
- incomplete Terms/support/export/deletion package
- dependency and advisor findings require triage
- no completed iOS/web release qualification

## Developer quality gate

Required scripts:

- `format`
- `format:check`
- `lint`
- `typecheck`
- `test`
- `test:integration`
- `test:e2e`
- `doctor`
- platform export/build checks

CI must use lockfile install and reject secret leakage.

## Testing pyramid

### Unit

- GPA/CGPA and finance calculations
- schedule recurrence/countdowns
- reminder timing/timezones
- OCR normalization/confidence mapping
- theme/token resolution
- role/scope helpers

### Component

- forms/validation
- empty/error/loading states
- role-aware controls
- timetable review
- assignment/exam lifecycle
- accessible navigation and modals

### Integration

- Supabase RLS per role/scope
- RPC authorization
- Storage policies/signed delivery
- Edge Function authentication/idempotency
- media lifecycle
- notification recipient resolution

### E2E

- signup → onboarding → useful dashboard
- student course join
- lecturer verification/assignment
- schedule change → affected student notification
- OCR review → timetable
- official/personal assignment distinction
- finance receipt/report/share/revoke
- academic discussion/chat membership
- hidden area lock/unlock/logout
- account export/delete

## Accessibility gate

- 44×44 minimum touch targets
- labels, roles, values, states and hints
- screen-reader focus order and modal trapping
- 200% text/no clipping
- color contrast
- not color-only
- reduced motion
- Android TalkBack and iOS VoiceOver
- web keyboard/focus when web ships
- tablet/orientation checks

## Security/privacy gate

- no unresolved critical/high finding
- RLS adversarial matrix green
- no service role or provider secret in client/build/log
- password recovery and session cleanup verified
- upload scan/quarantine verified
- data export complete
- deletion verified in DB, Storage and Cloudinary
- privacy-safe notification previews
- retention/sharing/revocation tested

## Performance/offline gate

Set measurable budgets before implementation:

- cold/warm startup
- dashboard query count and latency
- memory during image/document upload
- list frame stability
- APK/bundle size
- data transferred per dashboard/course view
- offline timetable/notes behavior
- cache size/expiry/clear

Test low-end Android and constrained networks.

## Observability gate

- crash reporting and source maps
- app version/release tags
- privacy-safe analytics
- structured Edge Function logs with correlation IDs
- push success/failure metrics
- cron/job failure alerts
- database/storage quota alerts
- incident severity/ownership/runbooks
- backup restore drill

## Legal/support gate

- approved Terms of Service
- hosted Privacy Policy
- community guidelines
- support/help/report problem
- age/student consent requirements by launch region
- consent/version records
- retention and subprocessors
- correct project license/third-party notices
- store data-safety/privacy forms

## Platform gate

Android:

- permissions minimized
- physical-device matrix
- internal/closed testing
- signed AAB and install/upgrade tests
- Play metadata/data safety/rating

iOS:

- APNs and TestFlight
- privacy manifest/API review
- tablet behavior
- deep/universal links
- App Store metadata/privacy

Web:

- production export
- CSP/security headers
- keyboard accessibility
- metadata/legal URLs
- native capability fallbacks

## Dependency gate

- Expo Doctor clean or documented exception
- Expo-compatible patch versions
- npm audit findings triaged individually
- no blind automated major upgrades
- dependency removals after social cleanup
- lockfile reviewed

## Release strategy

1. staging migration rehearsal
2. signed release candidate
3. internal QA
4. limited beta
5. monitored staged rollout
6. rollback/feature-flag readiness
7. post-launch review

No production submission before Phases 1–19 have evidence and sign-off.
