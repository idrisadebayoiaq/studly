# Social Removal and Academic Transformation Matrix

This document controls social removal. No listed asset should be deleted until
its callers, data, media and backend dependencies are accounted for.

## Decision legend

- **Preserve**: retain with limited changes
- **Transform**: retain infrastructure, replace product behavior and schema
- **Remove**: retire after write freeze and data/media cleanup
- **Review**: retain only if required by the final academic experience

## Routes

| Area | Current route | Decision | Replacement/dependency |
|---|---|---:|---|
| Academic Home | `app/(tabs)/index.tsx` | Preserve | Expand into Student dashboard |
| Community feed | `app/(tabs)/community.tsx` | Remove/Transform | Remove reel/feed; link academic spaces |
| Create tab | `app/(tabs)/create.tsx` | Transform | Academic quick-add only |
| Chat tab | `app/(tabs)/chat.tsx` | Transform | Secondary academic inbox |
| Social profile | `app/(tabs)/profile.tsx` | Transform | Role-specific academic profile |
| Post create/detail | `app/post/*` | Remove | Academic discussion composer in scoped spaces |
| Social discovery | `app/social/*` | Remove | Course/people search constrained by membership |
| Public user profile | `app/user/*` | Transform | Limited role profile |
| Status/stories | `app/chat/status/*` | Remove | No replacement |
| Direct/group chat | `app/chat/*` | Transform | Course/study/direct academic chat |
| Communities | `app/community/*` | Transform | Institution/course/department spaces |
| Settings blocked/report | `app/settings/blocked.tsx` | Transform | Keep block/report for academic communication |
| Private area | `app/private/*` | Preserve | Hidden access, harden lifecycle |
| Platform admin | `app/admin/*` | Transform | Platform safety + future scoped approvals |

## Client code

### Remove after dependency checks

- `components/social/*`
- social post hooks (`usePostLike`, `usePostSave`, `usePostRepost`, `usePostView`)
- `services/reposts.ts`, `services/views.ts`, `services/sounds.ts`
- status services/components
- social feed/profile grids
- `MediaPlaybackContext` if no remaining academic video playback coordination
- contact suggestion syncing if social discovery is removed

### Transform

- `services/posts.ts`: replace general posts with scoped academic discussions,
  or create a new service and retire it
- `services/communities.ts`: stop client-side school filtering; bind spaces to
  academic scopes with backend enforcement
- `services/chat.ts`: require membership/context authorization and server-side
  push fan-out
- `services/profiles.ts`: split private profile, public academic projection and
  role affiliations
- `services/notifications.ts`: remove social categories; add academic categories
- `services/moderation.ts`: apply to academic UGC/uploads
- `components/profile/*`: remove counters/grids; reuse avatar/about primitives

### Preserve

- `contexts/AuthContext.tsx`
- `contexts/AppLockContext.tsx`
- `contexts/PrivateVaultContext.tsx`
- `contexts/ThemeContext.tsx` (replace tokens later)
- reusable components under `components/ui`
- `services/academic.ts` and `services/timetable.ts` as migration sources
- `services/storage/*`

## Database objects

### Remove last

| Object group | Tables/functions |
|---|---|
| Social graph | `follows`, `friend_requests`, `friendships` |
| General posts | `posts`, `post_media`, `post_likes`, `post_comments`, `post_comment_likes` |
| Popularity | `post_views`, `post_reposts`, `feed_repost_events`, `saved_posts` |
| Entertainment audio | `sounds`, `post_sounds`, `sound_favorites` |
| Stories | `status_updates`, `status_items`, `status_views`, `status_mutes` |
| RPCs | `suggest_people`, `toggle_post_repost`, `record_qualified_post_view`, social counter triggers |

Before dropping, update:

- account export/delete
- reports/moderation foreign keys
- notification data/deep links
- media cleanup
- admin dashboards
- Storage buckets/policies
- Edge Functions and cron

### Transform

| Current | Target |
|---|---|
| `schools` | `institutions` plus formal hierarchy |
| `communities` | `community_spaces` with scope type/id |
| `community_members` | space memberships derived/approved by academic context |
| `conversations` | context-bound course/study/direct conversations |
| `conversation_members` | controlled memberships; no arbitrary role escalation |
| `profiles` | private profile + safe academic projection + affiliations |
| `admin_users` | platform admins; add separate scoped role assignments |
| `reports`, `moderation_queue` | generic academic-content safety workflow |
| `admin_announcements` | scoped official announcements model |

### Preserve

Private planner tables remain until their data is migrated to improved personal
planner models. Private collections/items, security settings, user settings,
notifications, push tokens, media assets and audit history remain.

## Storage and Edge Functions

| Asset | Decision |
|---|---:|
| `avatars`, `banners` | Preserve |
| `private-files` | Preserve and restrict MIME/size |
| `community-media` | Transform and enforce owner/scope access |
| `chat-media` | Transform to private authorized delivery |
| `post-media`, `status-media` | Remove after media purge |
| `cloudinary-signature`, `cloudinary-destroy` | Preserve and harden |
| `media-upload`, `media-cleanup` | Preserve and generalize |
| `send-push`, `process-reminders` | Preserve and harden |
| `compose-post-media`, `social-notify` | Remove |

## Device permissions/dependencies

After social removal, review:

- remove Contacts permission and `expo-contacts` if no approved academic contact
  import remains
- remove `WRITE_CONTACTS`
- retain microphone/audio only if academic voice chat/messages remain
- retain image/video/document pickers for profile, OCR, receipts, materials and
  academic communication

## Safe removal sequence

1. Add replacement academic navigation and services.
2. Stop new social writes with feature flags/server policy.
3. Disable social deep links and present a graceful legacy notification screen.
4. Export/archive existing social rows.
5. Run media reference report.
6. Delete unreferenced Cloudinary/Supabase objects.
7. Remove client routes/services.
8. Remove Edge Functions/cron.
9. Drop policies/functions/triggers.
10. Drop tables/buckets.
11. Regenerate database types and run RLS regression tests.

## Exit criteria

- No navigation points to social routes
- No active notification points to removed resources
- Academic Community and Chat pass membership/RLS tests
- Existing profile/private/academic data remains
- Social media assets have documented archive/purge results
- Clean schema replay succeeds without social objects
