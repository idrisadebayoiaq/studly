# Phase 3 Exit Record — Authentication and Roles

Date: 2026-08-16

## Delivered

### Authentication

- Added complete mobile password-recovery deep-link handling for:
  - PKCE authorization codes
  - token-hash verification links
  - access/refresh-token links
- Added a dedicated new-password screen with the existing password-strength rules.
- Added email-verification routing, status, and resend support.
- Unverified sessions are prevented from entering the authenticated application.
- Password-recovery sessions are held on the reset screen until the password is changed.
- Removed signup-time contact-discovery synchronization from the academic account flow.

### Sign-out isolation

- Current-device Expo/native push tokens are deleted before sign-out.
- Scheduled and displayed local notifications are cleared.
- TanStack Query and offline caches are cleared.
- Stored biometric session tokens are deleted.
- Supabase local session storage is cleared without signing the user out of unrelated devices.

### Academic access and roles

- Added server-authoritative affiliation request and review functions.
- Privileged implementations live in the non-exposed `private` schema.
- Public API wrappers are `SECURITY INVOKER`; only authenticated users may execute them.
- Affiliation review and role grant/revoke happen in one transaction.
- Verified student/lecturer affiliations grant the corresponding active role.
- Rejected, ended, or suspended affiliations revoke or suspend the corresponding role.
- Existing Studly super administrators were backfilled into `role_assignments`.
- Added a user-facing academic-access screen for:
  - email-verification status
  - affiliation request status
  - institution and affiliation selection
  - switching among active, server-issued roles
- Added a reusable frontend `RoleGate`. It only consumes role rows returned under RLS
  and does not grant database permission.

## Database migrations

- `20260816194038_phase3_auth_roles.sql`
- `20260816194833_phase3_backfill_platform_admin.sql`

Both migrations are present in the live migration ledger and the local filenames match
their live versions.

## Verification evidence

- Expo public configuration resolved all six new branding assets successfully.
- Expo SDK package versions were aligned to the current SDK 57 patch set, and
  `expo-image`, `expo-sharing`, and `expo-asset` were registered in `app.base.json`.
- Live RPC inspection confirmed `request_affiliation` and `review_affiliation`.
- RPC privilege inspection confirmed:
  - private implementations are not executable by `PUBLIC` or `anon`
  - authenticated users execute only the intended wrappers/private implementations
- Adversarial live RLS checks confirmed:
  - a normal authenticated user cannot self-grant `studly_super_admin`
  - a normal authenticated user cannot insert a pre-verified affiliation
- Database types were regenerated from the connected project after both migrations.
- Security advisors reported no new warning for the Phase 3 private-schema functions.

## Production-console requirements

Before release:

1. Add `studly://verify-email` and `studly://reset-password` to the Supabase Auth
   redirect allow list.
2. Enable leaked-password protection in Supabase Auth.
3. Exercise verification and recovery against a production-like mobile build; Expo Go
   does not represent the final custom-scheme behavior.

## Existing unrelated quality debt

The repository-wide TypeScript check still reports pre-existing social-era/generated-type
errors outside the Phase 3 files. They remain visible and must be removed as the social
modules are retired; they are not hidden by weakening TypeScript configuration.

## Exit decision

Phase 3's authorization gate is satisfied: selecting or editing a frontend role cannot
grant backend permission, and self-grant/self-verification attempts are denied by RLS.
Proceed to Phase 4 only after the production-console requirements above are recorded in
the deployment checklist.
