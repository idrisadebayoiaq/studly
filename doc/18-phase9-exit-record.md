# Phase 9 Exit Record — Announcements and Schedule Changes

Date: 2026-08-16

## Delivered

- Verified official academic announcement feed, distinct from Studly platform updates.
- Server-authoritative announcement scopes:
  - institution
  - faculty
  - department
  - programme
  - course offering
- Academic administrators can publish across their authorized hierarchy scope.
- Verified assigned lecturers/TAs can publish only for managed course offerings.
- Expiring announcements and up to five private attachments.
- Recipient-specific RLS and short-lived signed attachment URLs.
- Affected-student notification fan-out:
  - course announcements target enrolled students
  - broader scopes target verified student affiliations in the exact hierarchy
- Notification routing opens the official announcement detail.
- Transactional course schedule changes:
  - lock and update the official meeting
  - publish a course-scoped schedule-change announcement
  - notify enrolled students
  - persist old/new values, reason, actor, and linked announcement in one transaction
- Direct client update/delete on official course meetings is revoked, preventing audit bypass.

## Live migrations

- `20260816215439_phase9_academic_announcements`
- `20260816215911_phase9_announcement_performance`
- `20260816220844_phase9_attachment_access`
- `20260816221146_phase9_audit_hardening`
- `20260816221157_phase9_notification_insert_grant`

## Security verification

- RLS is enabled on announcements, attachments, deliveries, and schedule-change audit.
- Anonymous table and RPC access is denied.
- Clients cannot directly insert official announcements or update official meetings.
- Public mutation functions are SECURITY INVOKER wrappers over private SECURITY DEFINER
  helpers. Authenticated callers have EXECUTE on those private helpers (PostgREST still
  does not expose `private`); authorization stays inside the helpers.
- Recipient notifications are select/update only; content columns are immutable via
  trigger; DELETE is revoked; INSERT remains for admin RLS / DEFINER fan-out paths.
- Authorized course recipients can SELECT course-material `media_assets` and matching
  `private-files` objects (same pattern as announcement attachments).
- Composite foreign keys bind faculty, department, programme, and offering scopes to
  `institution_id`.
- Read and fan-out functions require matching institution and hierarchy IDs.
- Course publish and fan-out require the exact offering and institution, so identical
  course codes at different institutions cannot cross scope.
- Private attachment access reuses announcement recipient authorization.
- Phase 9 foreign keys have covering indexes.
- Regenerated database types and Phase 9 files have no targeted TypeScript or IDE
  diagnostics.
- Expo Doctor: 21/21 checks passed.

## Audit follow-up (2026-08-16)

Addressed blocking findings from [Audit Phase 9 announcements](baa07b08-8834-420a-a376-66f6e9ed06da):

- Fixed literal `\\n` corruption in local hierarchy migration sources so clean replay
  is possible (`20260816192708`, `20260816192808`).
- Restored EXECUTE on private Phase 7–9 INVOKER-target helpers.
- Hardened notification mutability and course-material media/storage SELECT.
- Corrected notification INSERT grant after an over-restrictive revoke.

Deferred (not required to close Phase 9): dedicated push outbox, publisher role
snapshots, occurrence-level meeting exceptions, platform `notify_all_users`
transactionality, and append-only hardening of generic `audit_logs`.

## Exit decision

Official announcements and schedule changes remain inside their institution and exact
academic scope. One institution's change cannot affect another institution's same-code
course. Phase 9 is complete.
