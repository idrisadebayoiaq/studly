# Storage and Media Strategy

## Objectives

- one metadata source (`media_assets`)
- no large binary/base64 data in PostgreSQL
- least-privilege delivery
- validated, moderated and traceable uploads
- deterministic replacement/deletion
- low-data transformations for older devices and slow networks

## Provider allocation

### Cloudinary

Use for transformable media:

- avatars and role profile images
- institution/course/community images
- course video/audio where approved
- receipt images when policy permits
- thumbnails/previews

Benefits: resizing, compression, format negotiation, thumbnails and CDN.

### Supabase Storage

Use private buckets for:

- academic PDF/documents
- private notes/files
- result documents
- generated reports
- sensitive receipts
- chat attachments requiring membership authorization

Store bucket/path, not expiring signed URLs.

## Bucket plan

| Current bucket | Target |
|---|---|
| `avatars` | Keep public delivery; owner upload via signed service |
| `banners` | Review; keep only for institution/role profiles if needed |
| `community-media` | Keep, re-scope and tighten ownership |
| `chat-media` | Make private; authorize conversation membership |
| `private-files` | Keep private; add limits and clearer prefixes |
| `post-media` | Freeze and remove after social archive |
| `status-media` | Freeze and remove |

Recommended path:

```text
{owner_id}/{purpose}/{entity_id}/{asset_id}/{safe_filename}
```

## `media_assets` lifecycle

```text
pending -> uploaded -> scanning -> approved -> attached
                              -> quarantined/rejected
attached -> delete_pending -> deleted
uploaded -> orphaned -> deleted
```

Only trusted backend code can change provider location, moderation state or
ownership after upload.

## Secure upload flow

1. Authenticated client requests upload intent.
2. Server validates purpose, scope membership, declared size/type and quota.
3. Server returns short-lived signed parameters or upload URL.
4. Provider validates actual bytes/format/size.
5. Server records provider response and detected metadata.
6. Scanner/moderator updates status.
7. A transaction attaches only an approved asset to its entity.
8. Background cleanup deletes expired unattached uploads.

Do not trust client MIME, extension, file size or moderation state.

## Validation policy

Define per-purpose allowlists:

- MIME and extension agreement
- byte-signature sniffing
- maximum size/dimensions/duration
- filename normalization
- document active-content rejection
- archive/executable rejection
- optional malware scanning

Client checks improve UX but never replace server checks.

## Moderation

Public/shared academic uploads:

- automated image/text/file checks
- `pending` or `quarantined` until policy allows display
- human review queue for uncertain content
- reports and immutable moderation events

Private-area safety requires policy/legal design. Client-side encryption prevents
server content scanning by definition; documentation must not claim perfect
detection. Enforce file-type safety before encryption where possible, provide
reporting for shared content, and obtain legal/security review before making
claims about encrypted private-content moderation.

## Deletion and replacement

Use server-side orchestration:

1. authorize actor and target
2. mark `delete_pending`
3. remove provider object idempotently
4. clear/repoint entity references
5. mark metadata `deleted`
6. record audit event

Profile replacement uploads first, commits new reference, then queues old asset
deletion. Failed uploads remain orphan candidates rather than breaking profiles.

## Existing implementation to reuse

- `mobile/services/storage/index.ts`
- provider router
- validation module
- Cloudinary transformations
- `cloudinary-signature`
- `cloudinary-destroy`
- `media-upload`
- `media-cleanup`
- profile asset IDs and cleanup

Required hardening:

- destroy only by owned `media_asset_id`
- never let public client provide arbitrary Cloudinary public ID
- dedicated upload-signing secret (not service-role fallback)
- align client/server limits
- do not persist signed URL as canonical URL
- bind upload intent to purpose/entity and actual bytes
- make cleanup general across academic entities

## Performance

- generate thumbnails and responsive Cloudinary URLs
- compress image uploads
- lazy-load and paginate attachments
- stream large files rather than buffering in JS
- support explicit offline downloads with size/expiry controls
- expose storage usage and safe cache clearing

## Social media retirement

Before removing `post-media`/`status-media`:

1. freeze writes
2. inventory references in profiles/posts/statuses/media_assets
3. preserve assets still referenced by retained profiles
4. export metadata if retention is required
5. delete CDN/Storage objects
6. mark metadata deleted
7. drop policies/buckets only after zero-reference verification

## Verification

- unauthorized owner/scope upload is denied
- spoofed MIME/size is rejected server-side
- quarantined files never receive shared delivery
- chat signed URL cannot be obtained by non-member
- replacing/deleting removes old object and metadata
- orphan cleanup is idempotent
- account deletion removes all user-owned provider objects
