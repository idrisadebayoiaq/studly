# Security and RLS Audit

## Risk summary

The live database reports RLS enabled on public tables, but several policies and
privileged APIs are unsafe. “RLS enabled” is not equivalent to correct
authorization.

## Critical findings

### 1. Chat RPC identity confusion

`get_conversation_summaries(p_user_id)` runs as `SECURITY DEFINER` and accepts
another user's ID. `get_or_create_direct_conversation(user_a, user_b)` does not
require either participant to equal `auth.uid()`.

Action:

- remove actor arguments
- derive actor from `auth.uid()`
- validate counterpart/context
- revoke direct execution of helper-only functions
- move privileged helpers to an unexposed schema

### 2. Push notification spoofing

`send-push` verifies that a JWT exists but accepts arbitrary recipient/title/body
and uses service-role access. Any signed-in user can fabricate pushes.

Action:

- internal-only dispatcher or event-specific authorized RPC/function
- resolve recipients from trusted rows
- client supplies target action ID, not recipient/content authority
- rate limits, idempotency, delivery receipts and audit

### 3. Cloudinary deletion bypass

Public-ID deletion does not prove ownership.

Action: require an owned `media_assets.id`; resolve provider identifiers and
resource type server-side.

### 4. Profile privacy is cosmetic

Authenticated users can select every profile column, including phone/contact
hashes and account moderation fields. UI visibility does not protect REST data.

Action:

- split private identity/affiliation/contact data
- expose a restricted `security_invoker` projection or safe RPC
- avoid `select('*')`
- move contact matching to private server-side HMAC or remove it

### 5. Storage isolation gaps

Community media permits broad modification; chat/status are publicly delivered.

Action:

- owner/entity-scoped writes
- private chat/course buckets
- membership-authorized signed delivery
- explicit MIME/size limits

### 6. Status audience

Audience is client-filtered. This feature is being retired; until retirement,
freeze creation or enforce audience in RLS.

### 7. Unauthenticated operational endpoints

`process-reminders` is JWT-disabled without a custom request secret.
`media-upload` and cleanup rely on custom mechanisms that require review.

Action:

- dedicated cron secrets or verified internal calls
- claim work atomically (`FOR UPDATE SKIP LOCKED`)
- mark sent only on confirmed success
- retry/dead-letter handling

## High risks

- `community_members` role update is too broad
- reaction insert may not prove message membership
- school insertion allows duplicates/spam
- `social-notify` trusts caller-supplied event IDs
- multiple public-schema `SECURITY DEFINER` functions are executable
- `pg_net` resides in `public`
- leaked-password protection disabled
- no generated database types
- no complete password recovery route
- sign-out leaves Query/offline/vault/decrypted caches
- private-vault KDF and metadata lifecycle need strengthening
- client can influence media metadata/moderation state

## Target authorization model

### Rules

1. Actor always derives from `auth.uid()`.
2. Client role values never grant permission.
3. Every shared academic action validates a verified membership/assignment.
4. Scopes never cross institution boundaries.
5. Administrative actions write audit logs.
6. Base sensitive tables are not broadly selectable.
7. `SECURITY DEFINER` is exceptional, minimized and explicitly granted.

### Role matrix

| Actor | Allowed scope |
|---|---|
| Student | own private/planner data; enrolled offerings |
| Representative | student access plus explicitly assigned communication actions |
| Lecturer | assigned offerings only |
| Department admin | their department |
| Faculty admin | their faculty |
| Institution admin | their institution |
| Super admin | platform operations, explicit and audited |

## Example policy intent

Student reads offering:

```sql
exists (
  select 1
  from course_enrollments ce
  where ce.course_offering_id = course_offerings.id
    and ce.user_id = (select auth.uid())
    and ce.status = 'active'
)
```

Lecturer updates official assignment:

```sql
exists (
  select 1
  from lecturer_assignments la
  where la.course_offering_id = assignments.course_offering_id
    and la.user_id = (select auth.uid())
    and la.status = 'verified'
)
```

All policies require explicit `USING` and `WITH CHECK` as appropriate. Cache
`auth.uid()` with `(select auth.uid())` where recommended and validate plans.

## Authentication/session hardening

- handle failed initial session load
- start/stop auth auto-refresh with AppState
- complete password-recovery deep link
- clear QueryClient, AsyncStorage user cache, vault keys and decrypted files on
  sign-out/account switch
- unregister or disassociate push tokens
- enable leaked-password protection
- keep tokens/secrets out of logs
- document JWT staleness when role assignments change

## Private-area hardening

- increase password/PIN KDF cost within device performance budget
- rate-limit/lockout server-side atomically where possible
- clear decrypted query/cache content on lock
- securely expire downloaded plaintext cache files
- avoid plaintext sensitive names/metadata where feasible
- ensure each collection uses an independent key
- set `private_items.media_asset_id` consistently
- stream large encryption/decryption operations
- never include private content in notification previews

## RLS test matrix

Every table/RPC gets:

- unauthenticated deny
- own-row success
- other-user deny
- same-scope allowed case
- cross-course deny
- cross-department deny
- cross-faculty deny
- cross-institution deny
- suspended/revoked assignment deny
- malicious client IDs ignored/denied
- mutation cannot change ownership/scope

Use pgtap or integration tests with separate Supabase users. Test Storage and Edge
Functions in addition to PostgREST.

## Advisor remediation

Before each schema phase exits:

- run security and performance advisors
- triage all `SECURITY DEFINER` grants
- fix unindexed foreign keys used by RLS
- consolidate multiple permissive policies
- remove unused indexes only after workload evidence
- move extension objects out of `public` when supported

## Security gate before feature scale

Do not wait until Phase 17 to address currently exploitable live paths. Phase 2
must include hotfixes for chat RPCs, push authorization, Cloudinary deletion,
profile projection and public chat/community Storage.
