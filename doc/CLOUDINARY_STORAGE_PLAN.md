# DEPRECATED — Social-Era Storage Plan

> Historical reference only. Use
> [04-storage-media-strategy.md](./04-storage-media-strategy.md) for the current
> academic product.

# Hybrid Cloudinary + Supabase Storage — Implementation Plan

> Status: **IMPLEMENTED (v1 wired)** — 2026-08-13  
> App: Studly (`mobile/`) — Expo + Supabase

See sections below for architecture. Manual: confirm Edge secrets are set (`CLOUDINARY_URL` or `CLOUDINARY_CLOUD_NAME` + `API_KEY` + `API_SECRET`).

---

## 0. Immediate security action (done)

| Finding | Action |
|---------|--------|
| `CLOUDINARY_URL` was in `mobile/.env` (client-loadable via Expo) | **Removed** from `.env` |
| `.gitignore` already ignores `.env` / `.env*.local` | Keep as-is |
| Workspace currently has **no git repo** at root | When you init/push, verify `.env` is never committed |
| Secret must live only in Edge Function secrets | Manual step (see Phase 3) |

**Do not** add `EXPO_PUBLIC_CLOUDINARY_*` or put the API secret back into any Expo env file.

**Manual step for you:** set Cloudinary secrets in Supabase Dashboard → Edge Functions → Secrets:

- Preferred: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- Or: `CLOUDINARY_URL` (server-only)

Rotate the API secret in Cloudinary if this machine/chat may have exposed it.

---

## 1. Current architecture (inspection)

### 1.1 Relevant project structure

```
mobile/
  lib/
    storage.ts              ← ONLY upload helper today (Supabase public buckets)
    supabase.ts             ← Auth client (EXPO_PUBLIC_* only)
    encryption.ts           ← Private vault crypto
  services/
    posts.ts                ← inserts post_media { media_url, media_type }
    chat.ts                 ← inserts message_media { media_url, media_type }
    private.ts              ← encrypted upload to private-files bucket
    communities.ts
    moderation.ts           ← local text moderation only
  app/
    profile/edit.tsx        ← uploadImage('avatars'|'banners')
    post/create.tsx         ← uploadPostMedia (single image)
    chat/[id].tsx           ← uploadChatMedia
    private/document/upload.tsx
  components/
    community/CommunityForm.tsx  ← community-media
    social/PostCard.tsx
    chat/MessageBubble.tsx
  supabase/functions/
    send-push/
    process-reminders/
    ❌ no cloudinary-signature yet
```

There is **no** `src/services/storage/` tree. Convention is `mobile/lib/` + `mobile/services/`.  
Plan adapts suggested structure to:

```
mobile/services/storage/
  index.ts
  types.ts
  storageRouter.ts
  supabaseStorage.ts
  cloudinaryStorage.ts
  mediaValidation.ts
  mediaRecords.ts
  quotas.ts
  transformations.ts
```

Keep `mobile/lib/storage.ts` as a thin facade (`pickImage`, re-exports) so existing imports don’t break during migration.

### 1.2 Existing Supabase Storage buckets

| Bucket | Public? | Size limit | Used by |
|--------|---------|------------|---------|
| `avatars` | yes | 5 MB | profile avatar |
| `banners` | yes | 10 MB | profile banner |
| `community-media` | yes | 10 MB | community avatar/banner |
| `post-media` | yes | 10 MB | post images |
| `chat-media` | yes | none set | chat images |
| `private-files` | **no** | none set | vault documents (client-encrypted) |

**Reuse decision:** keep all buckets. Social/public image/video traffic moves to Cloudinary; private/academic docs stay on Supabase (`private-files` + optional new `academic-files`). Do not delete old buckets until migration/cleanup pass.

### 1.3 Existing media-related tables

| Table | Role today |
|-------|------------|
| `post_media` | `post_id`, `media_url`, `media_type` — URL-only, no provider metadata |
| `message_media` | `message_id`, `media_url`, `media_type`, `file_name` — URL-only |
| `private_items` | `storage_path`, `mime_type` — Supabase private path + client encryption |
| `profiles` | `avatar_url`, `banner_url` — plain URLs |
| `communities` | `avatar_url`, `banner_url` — plain URLs |
| `moderation_queue` | report-driven; not upload-status pipeline |

**No** centralized `media` / `storage_usage` / subscription tables exist.  
**No** premium/subscription tables → build quota scaffolding only (no payments).

### 1.4 Existing upload code paths

| Call site | Function | Destination |
|-----------|----------|-------------|
| `profile/edit.tsx` | `uploadImage('avatars'\|'banners')` | Supabase public |
| `CommunityForm.tsx` | `uploadImage('community-media')` | Supabase public |
| `post/create.tsx` | `uploadPostMedia` | Supabase public `post-media` |
| `chat/[id].tsx` | `uploadChatMedia` | Supabase public `chat-media` |
| `services/private.ts` | `uploadPrivateFile` | Supabase private `private-files` (encrypted) |

Gaps vs requirements: no progress UI abstraction, no MIME validation beyond extension guess, no video picker, no Cloudinary, no quota, no orphan cleanup, no centralized media registry.

### 1.5 Environment variables (relevant)

| Variable | Location | Status |
|----------|----------|--------|
| `EXPO_PUBLIC_SUPABASE_URL` | `.env` | OK (client) |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | `.env` | OK (client) |
| `CLOUDINARY_URL` | was in `.env` | **Removed** — must be Edge secret only |
| `.env.example` | documents public Supabase vars only | Update with comments for server secrets |

### 1.6 Auth / RLS notes

- Auth: Supabase Auth via `AuthContext` + SecureStore adapter.
- Storage policies exist for avatars/banners/community/post; chat + private policies currently use broad `{public}` roles — **harden during Phase 8/14**.
- Private vault already encrypts bytes before upload — keep that model for sensitive private files (Supabase path).

---

## 2. Target hybrid architecture

```
UI screens
  → services/storage (uploadMedia / deleteMedia / getMediaUrl / createUpload / validateMedia)
      → storageRouter (purpose → provider)
          → cloudinaryStorage  (signed upload via Edge Function)
          → supabaseStorage    (direct authenticated bucket upload)
      → mediaRecords           (central media row + link tables)
      → quotas                 (server RPC check before finalize)
```

### Routing defaults (configurable in `storageRouter.ts`)

| Purpose | Provider |
|---------|----------|
| `profile`, `banner`, `post`, `community`, `chat` (image/video) | **Cloudinary** |
| thumbnails / delivery transforms | **Cloudinary** (dynamic URL) |
| `private`, `document`, `academic` | **Supabase Storage** |
| vault encrypted blobs | **Supabase `private-files`** (unchanged security model) |

Screens never import Cloudinary SDK secrets or choose folders.

---

## 3. Database plan (extend, don’t duplicate)

### 3.1 New table: `media_assets`

Central registry for both providers:

- `id`, `user_id`
- `provider` (`supabase` | `cloudinary`)
- `media_type` (`image` | `video` | `document` | `audio` | `other`)
- `purpose` (`profile` | `banner` | `post` | `chat` | `community` | `academic` | `private` | `document` | `other`)
- `storage_path` (Supabase path or null)
- `bucket` (Supabase bucket or null)
- `cloudinary_public_id` (or null)
- `secure_url`, `thumbnail_url` (nullable)
- `mime_type`, `format`, `file_size`, `width`, `height`, `duration`
- `original_filename`
- `status` (`pending` | `uploaded` | `attached` | `approved` | `rejected` | `flagged` | `orphan` | `deleted`)
- `moderation_status` (`pending` | `approved` | `rejected` | `flagged`)
- `created_at`, `updated_at`

RLS: owner read/write; admins read; no public write.

### 3.2 Extend existing relationship tables (additive)

- `post_media`: add nullable `media_asset_id` FK; keep `media_url` for backward compatibility during rollout
- `message_media`: add nullable `media_asset_id`
- `profiles`: optional `avatar_media_id` / `banner_media_id` (or continue URLs + resolve via assets)
- Prefer dual-write then cutover so old rows keep working

### 3.3 Quota scaffolding (no payments)

- `storage_usage` (`user_id`, `total_bytes`, `updated_at`)
- `storage_plans` or constants: FREE 500MB / PREMIUM 10GB / PRO 50GB (config table or code + DB check)
- RPC `assert_storage_quota(user_id, additional_bytes)` enforced before finalize
- Trigger on `media_assets` to maintain `storage_usage`

### 3.4 Orphan cleanup

- Insert `media_assets` with `status='pending'` before/around upload finalize
- Mark `orphan` if upload succeeds but attach fails
- Edge Function cron / scheduled job `cleanup-orphaned-media` deletes Cloudinary/Supabase objects for orphans older than N hours

---

## 4. Edge Functions plan

| Function | Purpose |
|----------|---------|
| `cloudinary-signature` | Auth required; validate purpose/media_type; build folder from `auth.uid()`; return signature + timestamp + cloud name + api key + folder + public_id prefix — **never secret** |
| `cloudinary-destroy` | Auth + ownership check; delete by public_id |
| `finalize-media` (optional) | Server-side quota + insert `media_assets` + status |
| `cleanup-orphaned-media` | Service-role cleanup |

Folder rules (server-built only):

```
studly/users/{uid}/profile|banner
studly/posts/{uid}/...
studly/communities/{uid}/...
studly/chats/{conversationId}/   ← verify membership first
studly/academic/{uid}/...        ← only if ever routed to Cloudinary
```

Reject client-supplied `userId` / arbitrary folders.

---

## 5. Client storage abstraction API

```ts
uploadMedia(input: UploadInput): Promise<MediaAsset>
deleteMedia(idOrRef): Promise<void>
getMediaUrl(asset, variant?: 'original' | 'feed' | 'thumb'): string
createUpload(purpose): UploadSession  // progress / cancel / retry
validateMedia(file, purpose): ValidationResult
```

Expo Cloudinary path:

1. validate locally  
2. invoke `cloudinary-signature` with JWT  
3. multipart upload to Cloudinary API  
4. insert/update `media_assets`  
5. link to post/profile/chat  
6. on failure → mark orphan / retry UI  

Supabase path: existing pattern + validation + quota + `media_assets` row + signed URLs for private buckets.

---

## 6. Integration order (phases)

| Phase | Work | Touches |
|-------|------|---------|
| **1** | Inspect (this doc) | — |
| **2** | Confirm buckets/policies; harden private/chat policies | SQL |
| **3** | You set Edge secrets; document in `.env.example` comments | Manual |
| **4** | Migration: `media_assets`, usage, FKs, RLS, RPCs | SQL |
| **5** | Create `services/storage/*` abstraction | New files |
| **6** | `cloudinary-signature` (+ destroy) Edge Functions | New functions |
| **7** | Expo Cloudinary uploader (progress/retry) | New + UI component |
| **8** | Wrap/extend Supabase storage service | Evolve `lib/storage.ts` |
| **9** | Router + config | New |
| **10** | Profile avatar/banner → Cloudinary (safe replace order) | `profile/edit.tsx` |
| **11** | Posts multi image/video → Cloudinary | `post/create.tsx`, `posts.ts` |
| **12** | Community media → Cloudinary | `CommunityForm.tsx` |
| **13** | Chat image/video → Cloudinary + membership check | `chat/*`, `chat.ts` |
| **14** | Private/academic remain Supabase; signed URLs; keep encryption | `private.ts` |
| **15** | Delete flows + orphan cleanup job | Edge + services |
| **16** | Quota enforce server-side | RPC + client precheck |
| **17** | Test matrix (see §8) | Manual / device |

---

## 7. What will change vs what will not

### Will change

- New storage service module + Edge Functions
- Profile/post/community/chat **social media** uploads route to Cloudinary
- New DB tables + additive columns on `post_media` / `message_media`
- Upload UX component with progress/retry
- `.env` remains public Supabase only
- Storage policy hardening for private/chat buckets

### Will not change (initially)

- Auth system, RLS patterns for core domain tables
- Private vault encryption model
- Timetable/academic productivity features
- Rewriting PostCard/MessageBubble beyond URL/asset resolution
- Fake payments / live Premium billing

### Compatibility

- Keep returning/consuming `media_url` during dual-write so existing UI keeps rendering
- Old Supabase public URLs remain valid until optional migration script

---

## 8. Test plan (minimum)

1. Profile upload / replace (old deleted only after new saved)  
2. Post image(s) + video  
3. Community avatar/banner  
4. Chat image/video (member only)  
5. Private document (Supabase) + deny other user  
6. Delete Cloudinary + Supabase assets  
7. Fail Cloudinary / fail DB after upload (orphan path)  
8. Quota exceeded  
9. Invalid MIME / oversized  
10. Unauthenticated signature request  
11. Folder impersonation attempt  
12. Network interrupt / app restart mid-upload  

---

## 9. Manual steps you must do

1. **Rotate Cloudinary API secret** if it was ever in client env/chat.  
2. In Supabase project secrets, set Cloudinary server credentials (not Expo).  
3. Deploy Edge Functions (`supabase functions deploy cloudinary-signature` …).  
4. Rebuild Expo app after new native deps (if image compressor added).  
5. Create Cloudinary upload preset **only if** using unsigned presets — preferred path is **signed uploads** (no unsigned preset required).  
6. Confirm Cloudinary folder permissions / moderation settings as desired.

---

## 10. Security concerns to track

- Client `.env` had API secret → removed; rotate recommended  
- Public social buckets today; moving new media to Cloudinary reduces reliance, but old objects remain public URLs  
- `private-files` / `chat-media` policies use broad roles → must tighten to `authenticated` + path/`folder` ownership / conversation membership  
- Never log signature payloads with secrets  
- Moderation status must gate publish for posts when pipeline enabled (start with `pending`→`approved` auto for trusted types, flag extensibility)

---

## 11. Approval gate

**No feature code will be written until you approve this plan** (except the already-completed removal of `CLOUDINARY_URL` from client `.env`).

Reply with:

- **Approve** — start Phase 3–6 scaffolding, then profile integration  
- **Approve with changes** — list edits to routing/schema  
- **Hold** — keep plan only
