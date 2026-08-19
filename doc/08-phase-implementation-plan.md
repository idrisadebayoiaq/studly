# STUDLY Twenty-Phase Implementation Plan

Each phase requires its exit gate. Do not combine all phases into one change.

## Phase 1 — Audit and planning

Deliver:

- current architecture/schema/integration audit
- social removal matrix
- target model, RLS, storage, navigation and theme specs
- migration and quality runbooks

Exit: documents approved; no product/database implementation performed.

## Phase 2 — Reproducible database architecture

Deliver:

- backup and live schema capture
- reconcile ~37 live migrations with local source
- clean migration baseline/config/seed strategy
- generated TypeScript database types
- close critical chat RPC/push/profile/storage/Cloudinary authorization holes
- additive hierarchy schema

Exit: clean local/staging replay succeeds; schema diff understood; critical
adversarial tests pass.

## Phase 3 — Authentication and roles

Deliver:

- retain existing Supabase Auth identities
- complete password recovery/email verification
- affiliations and scoped role assignments
- role switcher/gates
- sign-out cache/key/token cleanup
- student/lecturer verification states

Exit: frontend role values cannot grant backend permission; role RLS tests pass.

## Phase 4 — Institution and academic hierarchy

Deliver:

- institution request/search/review
- faculties, departments, programmes, levels
- sessions and semesters
- profile academic affiliation
- institution/department administrator scopes

Exit: duplicate prevention and cross-institution denial verified.

## Phase 5 — Student experience

Deliver:

- academic onboarding
- Student navigation shell
- useful Home dashboard
- role-specific profile/settings
- academic quick actions and empty states

Exit: new student reaches a useful dashboard without social routes.

## Phase 6 — Timetable and OCR

Deliver:

- reliable manual/CSV/ICS timetable
- daily/weekly/calendar views
- OCR upload/job/extraction with confidence
- mandatory review/correction
- recurrence, timezone and exception handling
- configurable reminders

Exit: OCR never saves without confirmation; deterministic timetable/reminder
tests pass.

## Phase 7 — Courses and enrollment

Deliver:

- course catalog and scoped offerings
- lecturer/representative assignments
- join-code creation/redemption/expiry
- My Courses and course details
- materials, schedule and enrollment

Exit: identical course codes at different institutions are isolated by RLS.

## Phase 8 — Lecturer experience

Deliver:

- lecturer onboarding/verification
- lecturer dashboard
- assigned courses, students, schedule and materials
- controlled communication

Exit: lecturer can manage only verified assigned offerings.

## Phase 9 — Announcements and schedule changes

Deliver:

- course/programme/department/faculty/institution scopes
- verified official presentation
- schedule-change transaction and audit
- affected-student notification fan-out
- expiry/attachments

Exit: one institution’s change never affects another’s same-code course.

## Phase 10 — Study, planner, assignments and exams

Deliver:

- planner lifecycle (detail/edit/delete/status)
- official versus personal assignments/exams
- study timer resilient to background/process lifecycle
- goals/revision planning/materials/past questions
- offline-friendly notes/timetable

Exit: no fake buttons; overdue/reminders/background recovery verified.

## Phase 11 — Results, CGPA and academic journey

Deliver:

- grading scales, semester GPA and CGPA
- student-entered versus institution-verified labels
- progression and milestones
- optional result reports

Exit: source/verification is always visible; calculations tested per scale.

## Phase 12 — Finance, receipts and reports

Deliver:

- expenses/categories/funding sources
- receipt/PDF upload and OCR review
- self-reported/receipt-attached/verified states
- summaries and professional PDF
- sharing, expiration and revocation

Exit: no receipt is called verified without a verifier; finance is owner-private.

## Phase 13 — Academic chat and community

Deliver:

- remove general feed/status/social graph
- scoped community spaces and discussions
- course/study/direct chat
- controlled membership, blocking/reporting/moderation
- private attachment delivery

Exit: social routes/tables are frozen or removed per runbook; cross-scope tests
pass.

## Phase 14 — Secret/private area

Deliver:

- preserve hidden trigger and two-layer collection locks
- session/cache/file cleanup
- cryptographic parameter review
- safer metadata and large-file handling
- no private notification previews

Exit: lock/logout clears plaintext/session material; security review passes.

## Phase 15 — Moderation and upload safety

Deliver:

- server-side upload validation
- moderation states/quarantine
- reporting/human review/audit
- malware/dangerous document strategy
- academic community guidelines

Exit: rejected/quarantined shared content cannot be delivered.

## Phase 16 — Five-theme design system

Deliver:

- Academic Blue default plus Indigo/Emerald/Amber/Rose
- light/dark/system
- centralized semantic tokens/typography/motion
- component migration and brand assets

Exit: contrast/scaling checks pass; legacy hard-coded brand removed.

## Phase 17 — Security and RLS audit

Deliver:

- full role/table/RPC/Storage/Edge adversarial matrix
- advisor remediation
- rate limits/idempotency/audit coverage
- session/token/security logging review
- independent security review

Note: currently exploitable issues are hotfixed in Phase 2; this phase is the
complete audit.

Exit: no unresolved critical/high authorization finding.

## Phase 18 — Performance and offline optimization

Deliver:

- query/index profiling
- pagination and subscription budgets
- media transformations
- offline cache policy and mutation reconciliation
- old-device/slow-network/storage testing

Exit: agreed startup/query/memory/network budgets pass.

## Phase 19 — Testing

Deliver:

- unit/component/integration tests
- RLS and Edge Function suites
- mobile E2E critical journeys
- accessibility/device/orientation matrix
- Android/iOS/web qualification

Exit: CI and acceptance suite green; release candidate signed.

## Phase 20 — Production preparation

Deliver:

- Terms/Privacy/consent/support/data lifecycle
- observability, alerts, runbooks and backup restore
- store assets/permissions/data-safety/privacy manifests
- staged rollout and rollback

Exit: go/no-go checklist signed; no placeholder production flow.

## Cross-phase rules

- migrations are additive before destructive
- every schema phase regenerates types
- every shared feature ships RLS tests
- every upload feature ships cleanup tests
- old route/table removal follows reference scan and data retention decision
- verify on Android throughout; qualify iOS/web before production
- document decisions as architecture records
