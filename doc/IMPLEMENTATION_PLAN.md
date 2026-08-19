# DEPRECATED — Studly Social-Ecosystem Plan

> Historical reference only. Do not implement from this document. The current
> source of truth begins at [README.md](./README.md) and
> [08-phase-implementation-plan.md](./08-phase-implementation-plan.md).

# Studly — Full Implementation Plan

**App name:** Studly  
**Stack:** Expo (React Native) + Supabase  
**Goal:** One student ecosystem for academics, productivity, social, chat, and a discreet private area.

This document is the master build guide. Work through phases in order. Do not skip foundation, RLS, or security steps.

---

## Table of contents

1. [Architecture overview](#1-architecture-overview)
2. [Prerequisites and initial setup](#2-prerequisites-and-initial-setup)
3. [Project structure](#3-project-structure)
4. [Timetable system — three upload options](#4-timetable-system--three-upload-options)
5. [Database schema and RLS](#5-database-schema-and-rls)
6. [Phase 1 — Foundation](#phase-1--foundation)
7. [Phase 2 — Academic productivity](#phase-2--academic-productivity)
8. [Phase 3 — Timetable intelligence](#phase-3--timetable-intelligence)
9. [Phase 4 — Social](#phase-4--social)
10. [Phase 5 — Chat and communities](#phase-5--chat-and-communities)
11. [Phase 6 — Private area](#phase-6--private-area)
12. [Phase 7 — Safety and administration](#phase-7--safety-and-administration)
13. [Phase 8 — Production hardening](#phase-8--production-hardening)
14. [Complete screen inventory](#14-complete-screen-inventory)
15. [Notifications strategy](#15-notifications-strategy)
16. [Cross-school community model](#16-cross-school-community-model)
17. [Security checklist](#17-security-checklist)
18. [Testing strategy](#18-testing-strategy)
19. [Deployment checklist](#19-deployment-checklist)
20. [Master completion checklist](#20-master-completion-checklist)

---

## 1. Architecture overview

### High-level diagram

```
┌─────────────────────────────────────────────────────────────┐
│                     EXPO MOBILE APP                          │
│  Home │ Community │ Create │ Chat │ Profile │ (Hidden Vault) │
└──────────────────────────┬──────────────────────────────────┘
                           │
         ┌─────────────────┼─────────────────┐
         ▼                 ▼                 ▼
   Supabase Auth    Supabase Postgres   Supabase Storage
   (login/session)  (RLS on all tables)  (public + private)
         │                 │                 │
         └─────────────────┼─────────────────┘
                           ▼
              Supabase Edge Functions
              (OCR, moderation, notifications, cron)
                           │
                           ▼
              Supabase Realtime (chat, notifications)
```

### Core principles

| Principle | Rule |
|-----------|------|
| **Courses as hub** | Tasks, notes, exams, study sessions, and timetable entries link to courses where possible |
| **Home as dashboard** | Timetable, tasks, goals, and productivity aggregate on Home |
| **Confirm before activate** | Timetable data (from any of the 3 options) is never live until the student confirms |
| **RLS everywhere** | No table in `public` without Row Level Security |
| **Hidden ≠ secure** | Private area uses encryption + auth, not just hidden UI |
| **Follow ≠ Friends** | Two separate social graphs |
| **Cross-school open** | Communities can be school-specific or open to all schools |

### Technology choices

| Layer | Choice |
|-------|--------|
| Mobile | Expo SDK 52+ (managed workflow, dev client for native modules) |
| Navigation | Expo Router (file-based) |
| State | TanStack Query + Zustand (or React Context for small slices) |
| Forms | React Hook Form + Zod |
| UI | NativeWind (Tailwind) or custom design system |
| Backend | Supabase |
| Auth | Supabase Auth (email + password, optional OAuth later) |
| DB | PostgreSQL via Supabase |
| Files | Supabase Storage (public bucket + private bucket) |
| Realtime | Supabase Realtime subscriptions |
| Push | Expo Notifications + Edge Function triggers |
| OCR (Phase 3) | On-device ML Kit or server-side Tesseract via Edge Function |
| Encryption (Phase 6) | expo-crypto + libsodium (or expo-secure-store for keys) |
| Biometrics | expo-local-authentication |

---

## 2. Prerequisites and initial setup

### Accounts and tools

- [ ] Node.js 20 LTS
- [ ] npm or pnpm
- [ ] Expo CLI (`npx expo`)
- [ ] Supabase account and project (project ref already configured in `.cursor/mcp.json`)
- [ ] Git
- [ ] iOS Simulator / Android Emulator or physical device
- [ ] EAS account (for production builds later)

### Day 0 — Create the project

```bash
# From repo root
npx create-expo-app@latest studly --template tabs
cd studly
npx expo install @supabase/supabase-js expo-secure-store
npm install @tanstack/react-query zod react-hook-form @hookform/resolvers
npx expo install expo-router expo-notifications expo-image-picker expo-document-picker
npx expo install expo-local-authentication expo-crypto react-native-gesture-handler
```

### Environment variables

Create `.env` (never commit secrets):

```env
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_publishable_or_anon_key
```

Add `.env` to `.gitignore`.

### Supabase local (optional but recommended)

```bash
npm install -g supabase
supabase init
supabase link --project-ref YOUR_PROJECT_REF
```

Use migrations for all schema changes (`supabase migration new <name>`).

---

## 3. Project structure

```
studly/
├── app/                          # Expo Router screens
│   ├── (auth)/                   # Login, signup, verification
│   ├── (tabs)/                   # Main tab navigator
│   │   ├── index.tsx             # Home
│   │   ├── community.tsx
│   │   ├── create.tsx
│   │   ├── chat.tsx
│   │   └── profile.tsx
│   ├── timetable/                # Timetable flows
│   ├── courses/
│   ├── notes/
│   ├── tasks/
│   ├── private/                  # Hidden routes (no tab)
│   └── _layout.tsx
├── components/
│   ├── ui/
│   ├── home/
│   ├── timetable/
│   ├── community/
│   └── private/
├── lib/
│   ├── supabase.ts
│   ├── auth.ts
│   ├── encryption.ts             # Phase 6
│   └── notifications.ts
├── hooks/
├── services/                     # API / Supabase queries
├── types/
├── constants/
├── supabase/
│   ├── migrations/
│   └── functions/                # Edge Functions
└── doc/                          # This documentation
```

---

## 4. Timetable system — three upload options

When a student has **no active timetable**, or taps **Add / Update Timetable**, show a **choice screen** first. The student must pick **one** method. All three paths end at the same **Review & Confirm** screen before the schedule goes live.

### Choice screen UX

**Screen:** `TimetableMethodScreen`

**Title:** How do you want to add your timetable?

| Option | Icon | Label | Description |
|--------|------|-------|-------------|
| **Option 1** | 📸 | **Scan Timetable** | Take a photo of your printed or digital timetable. We'll extract your classes for you to review. |
| **Option 2** | ✏️ | **Manual Entry** | Add your classes yourself — day, time, subject, and room. |
| **Option 3** | 📁 | **Import File** | Upload an ICS (calendar) or CSV file from your school portal or spreadsheet. |

**Rules:**

- Student selects exactly one option per onboarding flow
- They can switch method later via Settings → Timetable → "Change how I added my schedule" (re-opens choice screen)
- All paths produce the same `timetable_entries` rows after confirmation
- Nothing is scheduled for notifications until **Confirm Timetable** is tapped

---

### Option 1 — Scan Timetable

**Flow:**

```
Choice → Camera / Gallery → Image quality check → OCR extract → Review screen → Confirm
```

**Steps:**

1. Open camera or pick image from gallery
2. **Image quality detection** (client-side heuristics: blur score, brightness, rotation)
   - If poor: show *"The timetable isn't clear enough. Please take another picture."*
3. Send image to Edge Function `process-timetable-scan` (or run on-device OCR)
4. OCR returns raw text; parser converts to structured rows:
   - day, start_time, end_time, subject, course_code, room, lecturer (optional)
5. Navigate to **Timetable Review** with pre-filled rows (editable)
6. Student edits, adds, deletes rows
7. Set **semester start/end** and **recurrence** (weekly default)
8. **Confirm Timetable** → write to DB → schedule local push notifications

**Tech (Phase 3):**

- `expo-camera` or `expo-image-picker`
- Edge Function: Tesseract OCR or Google Cloud Vision (if budget allows) — **no LLM required for v1**
- Parser: regex + rule engine for common formats (`Mon 10:00-12:00 CSC201 B204`)

**Fallback:** If OCR fails, offer *"Try Manual Entry"* or *"Try Import File"* without losing progress.

---

### Option 2 — Manual Entry

**Flow:**

```
Choice → Manual builder → Review screen → Confirm
```

**Steps:**

1. **Semester dates** — start and end (required first)
2. **Add class form** (repeatable):
   - Day of week (Mon–Sun)
   - Start time / End time
   - Subject name
   - Course code (optional, link to course)
   - Room / Building (optional)
   - Lecturer (optional)
   - Recurrence: Weekly (default) | One-time
3. **Quick add grid** — list of added classes with Edit / Delete on each row
4. **Add another class** button
5. Continue → **Timetable Review** (same screen as Option 1)
6. **Confirm Timetable**

**Use cases:**

- No printed timetable available
- OCR failed or student prefers control
- Small number of classes

---

### Option 3 — Import File

**Flow:**

```
Choice → Pick file (ICS or CSV) → Parse → Review screen → Confirm
```

**Supported formats:**

| Format | Extension | Notes |
|--------|-----------|-------|
| **ICS/iCal** | `.ics` | Standard calendar export from Google Calendar, Outlook, school portals |
| **CSV** | `.csv` | Studly template: `day,start_time,end_time,subject,course_code,room,lecturer` |

**Steps:**

1. `expo-document-picker` — select `.ics` or `.csv`
2. Validate file type and size (e.g. max 5 MB)
3. Parse client-side or via Edge Function `parse-timetable-import`
4. Map parsed events to `timetable_entries` draft rows
5. **Timetable Review** — student fixes mismapped rows
6. **Confirm Timetable**

**CSV template:** Provide downloadable template from in-app link or Supabase Storage public template file.

**Error handling:**

- Invalid format → clear message + link to template
- Partial parse → show what was imported + manual fix on review screen

---

### Shared: Timetable Review screen

**Screen:** `TimetableReviewScreen`

All three options land here before activation.

**Shows:**

- Grouped by day (Monday … Sunday)
- Each row: time, subject, room, course code
- Actions per row: **Edit** | **Delete**
- **Add class** (manual row insert)
- Semester dates (editable)
- Default reminder preference (5 / 10 / 15 / 30 / 60 min)

**Primary CTA:** `Confirm Timetable`  
**Secondary:** `Start over` (returns to three-option choice)

---

### Shared: Editable and deletable after confirmation

Once active, students manage timetable from **Timetable** tab/screen:

| Action | Behavior |
|--------|----------|
| **Edit single occurrence** | Creates exception for one date; original series unchanged |
| **Edit this and future** | Splits series from selected date |
| **Edit all** | Updates entire recurring series |
| **Delete single** | One cancelled class (exception) |
| **Delete series** | Removes all future occurrences (e.g. dropped course) |
| **End series early** | Set recurrence end date |

**Database:** `timetable_entries` + `timetable_exceptions` (see Section 5).

**Home integration:** Current/next lecture computed from active entries minus exceptions.

---

## 5. Database schema and RLS

Apply via Supabase migrations. Enable RLS on **every** table.

### Profiles and settings

```sql
-- profiles (extends auth.users)
profiles (
  id uuid PK references auth.users,
  username text unique,
  display_name text,
  avatar_url text,
  bio text,
  school_id uuid references schools,
  department text,
  course_level text,
  created_at timestamptz
)

user_settings (user_id, theme, language, ...)
privacy_settings (user_id, field_name, visibility) -- public|followers|friends|private
security_settings (
  user_id,
  private_trigger_type,      -- long_press | hotspot | gesture
  private_trigger_config,    -- jsonb
  auto_lock_seconds,
  biometric_enabled
)
```

### Academic

```sql
schools (id, name, country, ...)
courses (id, user_id, name, code, lecturer, school_id, semester, ...)
course_members (...) -- future: shared courses

timetables (
  id, user_id, semester_start, semester_end,
  is_active, source_method,  -- scan | manual | import
  created_at
)

timetable_entries (
  id, timetable_id, user_id, course_id nullable,
  day_of_week int,           -- 0=Sun .. 6=Sat
  start_time time,
  end_time time,
  subject text,
  course_code text,
  room text,
  lecturer text,
  recurrence_rule text,      -- weekly default
  recurrence_end date,
  reminder_minutes int default 10
)

timetable_exceptions (
  id, entry_id, exception_date date,
  type text,                 -- cancelled | modified
  override_start time nullable,
  override_end time nullable,
  override_room text nullable
)

tasks, task_attachments, notes, note_tags, exams, exam_topics,
calendar_events, study_sessions, goals, goal_milestones
```

### Social

```sql
posts, post_media, post_likes, post_comments, comment_likes,
follows, friend_requests, friendships, saved_posts
```

### Communities

```sql
communities (
  id, name, slug, description, avatar_url,
  school_id uuid nullable,     -- null = cross-school / topic community
  visibility text,             -- public | private
  join_policy text             -- open | approval | school_only
)
community_members, community_roles, community_posts
```

### Chat

```sql
conversations, conversation_members, messages, message_media, message_reactions
```

### Notifications and safety

```sql
notifications, notification_preferences,
reports, moderation_events, blocked_users, muted_users
```

### Private area

```sql
private_items (
  id, user_id, type,           -- note | file | journal | goal | document
  title text,
  encrypted_metadata bytea,     -- optional E2E title if needed
  storage_path text nullable,
  created_at, updated_at
)
-- Content encrypted client-side before upload where applicable
```

### Admin

```sql
admin_users, audit_logs, moderation_queue
```

### RLS policy patterns

| Table | Policy |
|-------|--------|
| `profiles` | SELECT: based on privacy_settings; UPDATE: own row only |
| `timetable_*` | ALL: `auth.uid() = user_id` |
| `messages` | SELECT: conversation members only |
| `private_items` | ALL: `auth.uid() = user_id` |
| `communities` | SELECT: public or member; INSERT: authenticated |
| `posts` | SELECT: respect visibility + blocks |

Run `get_advisors` (security) after each migration batch.

---

## Phase 1 — Foundation

**Goal:** Runnable app with auth, navigation, design system, Supabase connected, base schema + RLS.

### Tasks

| # | Task | Details |
|---|------|---------|
| 1.1 | Initialize Expo project | Tabs template, TypeScript, Expo Router |
| 1.2 | Design system | Colors, typography, spacing, Button, Input, Card, Avatar |
| 1.3 | Supabase client | `lib/supabase.ts`, SecureStore adapter for session |
| 1.4 | Auth screens | Splash, Welcome, Sign Up, Login, Verification, Password Recovery |
| 1.5 | Auth flow | Session persistence, protected routes, logout |
| 1.6 | Student setup | Onboarding: name, username, school picker, avatar upload |
| 1.7 | Tab navigation | Home, Community, Create, Chat, Profile (placeholders OK) |
| 1.8 | Migrations | `profiles`, `schools`, `user_settings`, `privacy_settings`, `security_settings` |
| 1.9 | RLS | All Phase 1 tables |
| 1.10 | Storage bucket | `avatars` (public read, owner write) |

### Deliverables

- User can sign up, verify email, log in, complete profile
- Tabs render; unauthenticated users redirected to auth
- Profile row created on signup (trigger or client)

### Phase 1 checklist

- [ ] Expo app runs on iOS and Android
- [ ] Supabase Auth works end-to-end
- [ ] RLS verified with second test user
- [ ] Avatar upload works
- [ ] No secrets in git

---

## Phase 2 — Academic productivity

**Goal:** Home dashboard (without live timetable yet), courses, tasks, notes, exams, calendar, study timer, goals, progress.

### Tasks

| # | Task | Details |
|---|------|---------|
| 2.1 | Courses CRUD | List, create, edit, delete, course detail hub |
| 2.2 | Tasks | CRUD, status, priority, due date, reminders, course link |
| 2.3 | Notes | Rich text editor, tags, pin, favourite, course association |
| 2.4 | Exams | CRUD, countdown, revision checklist, course link |
| 2.5 | Study timer | Pomodoro + custom; log `study_sessions` linked to course |
| 2.6 | Goals | Targets, deadlines, milestones, progress |
| 2.7 | Calendar | Unified view: tasks, exams, study sessions, personal events |
| 2.8 | Home dashboard v1 | Greeting, today's tasks, goals snippet, productivity stats |
| 2.9 | Progress screen | Weekly study time, tasks completed, goal % |
| 2.10 | Migrations | All academic tables + RLS |
| 2.11 | Home placeholder | "Add your timetable" CTA → links to Phase 3 choice screen |

### Deliverables

- Full academic workflow without timetable
- Home shows tasks, goals, productivity (timetable block shows empty state)

### Phase 2 checklist

- [x] Course detail shows linked tasks, notes, exams, study time
- [x] Task reminders fire locally
- [x] Study sessions accumulate on course and progress
- [x] Calendar shows all event types

---

## Phase 3 — Timetable intelligence

**Goal:** Three-option timetable onboarding, review/confirm, recurring classes, edit/delete, lecture notifications, Home integration.

### Tasks

| # | Task | Details |
|---|------|---------|
| 3.1 | **TimetableMethodScreen** | Three options UI (Scan, Manual, Import) |
| 3.2 | Manual entry flow | Form + grid builder → review |
| 3.3 | Import flow | Document picker, ICS parser, CSV parser, template download |
| 3.4 | Scan flow | Camera/gallery, quality check, OCR Edge Function, parser |
| 3.5 | TimetableReviewScreen | Shared review, edit/delete rows, add row, semester dates |
| 3.6 | Confirm & persist | Write `timetables` + `timetable_entries`, set `source_method` |
| 3.7 | Recurrence engine | Generate occurrences between semester_start and semester_end |
| 3.8 | Exceptions | Cancel/modify single occurrences |
| 3.9 | Edit/delete UI | This / future / all series actions |
| 3.10 | Timetable views | Day, week, semester overview |
| 3.11 | Notifications | Schedule local notifications per entry; per-course reminder settings |
| 3.12 | Home integration | Current/next lecture, today's schedule, countdown |
| 3.13 | Migrations | `timetables`, `timetable_entries`, `timetable_exceptions` + RLS |

### Edge Functions

| Function | Purpose |
|----------|---------|
| `process-timetable-scan` | OCR + text → JSON rows |
| `parse-timetable-import` | ICS/CSV → JSON rows (optional if client parses) |

### Phase 3 checklist

- [x] All three options reach the same review screen
- [x] Confirm required before notifications start
- [x] Recurring classes stop after semester end
- [x] Edit/delete series works correctly (review + manage; skip next occurrence)
- [x] Home shows correct current/next class
- [x] Poor scan image rejected with helpful message
- [ ] Native ML Kit / Edge OCR (deferred — scan uses photo + manual CSV)

---

## Phase 4 — Social

**Goal:** Community feed, posts, follow, friends, profiles, privacy, search, block, mute, report.

### Tasks

| # | Task | Details |
|---|------|---------|
| 4.1 | Posts CRUD | Text, images, video, polls; course/community tags |
| 4.2 | Feed tabs | For You, Following, Friends |
| 4.3 | Engagement | Like, comment, reply, share, save |
| 4.4 | Follow system | Follow, follow back, notifications |
| 4.5 | Friend system | Request, accept, decline, unfriend |
| 4.6 | Profiles | Public view, followers/following lists, posts, media |
| 4.7 | Privacy settings | Per-field visibility |
| 4.8 | Search | Students, communities, posts (respect blocks) |
| 4.9 | Block and mute | Hard block vs soft mute |
| 4.10 | Report | Posts, comments, users → `reports` table |
| 4.11 | Migrations | Social tables + RLS + storage `post-media` |
| 4.12 | Basic validation | File type/size checks on upload |

### Phase 4 checklist

- [x] Follow and friends behave independently
- [x] Privacy settings hide fields correctly
- [x] Blocked users cannot message or view restricted content
- [x] Feed respects mute and block

---

## Phase 5 — Chat and communities

**Goal:** 1:1 chat, group chat, realtime, communities (including cross-school discovery).

### Tasks

| # | Task | Details |
|---|------|---------|
| 5.1 | Conversations | 1:1 chat, message list, realtime subscribe |
| 5.2 | Messaging | Text, emoji, reactions, images, files, read receipts, typing |
| 5.3 | Group chat | Create group, admins, member management |
| 5.4 | Communities CRUD | Create, join, leave, rules, moderators |
| 5.5 | Community posts | Feed per community |
| 5.6 | Discovery | Browse by school, topic, all; cross-school join |
| 5.7 | Join policies | Open, approval, school_only |
| 5.8 | Migrations | Chat + community tables + RLS |
| 5.9 | Realtime | Enable for `messages`, `notifications` |

### Phase 5 checklist

- [ ] Messages arrive in realtime
- [ ] Student from School A can join School B public community
- [ ] Group chat admin can remove members
- [ ] Report message flow works

---

## Phase 6 — Private area

**Goal:** Hidden access, second-factor unlock, encrypted private workspace, manual items, auto-lock.

### Tasks

| # | Task | Details |
|---|------|---------|
| 6.1 | Trigger setup | Settings → Security → choose long-press / hotspot / gesture |
| 6.2 | Hidden detection | Implement triggers on Home (no visible UI) |
| 6.3 | Auth screen | Pattern, PIN, biometric (expo-local-authentication) |
| 6.4 | Key derivation | Argon2id hash of PIN/pattern → Secure Store |
| 6.5 | Encryption layer | Client-side encrypt note/file content before upload |
| 6.6 | Private home | List private items by type |
| 6.7 | Manual CRUD | Private notes, journal, documents, media, goals |
| 6.8 | Private storage bucket | RLS + signed URLs only |
| 6.9 | Session management | In-memory unlock key, timeout, lock on background |
| 6.10 | Brute-force protection | Increasing delay after failed attempts |
| 6.11 | Migrations | `private_items` + storage policies |

### Recommended default trigger

**Long-press profile avatar on Home for 2 seconds** — configurable in settings.

### Private item types (manual create)

- Private note (rich text)
- Journal entry (dated)
- Document (file upload)
- Media (photo/video)
- Private goal
- Personal information (structured fields)

### Phase 6 checklist

- [ ] No tab or label exposes private area in normal UI
- [ ] Wrong PIN does not reveal vault existence beyond generic error
- [ ] Auto-lock on background works
- [ ] Files not accessible via permanent public URL
- [ ] User can create and delete manual items freely

---

## Phase 7 — Safety and administration

**Goal:** Content moderation pipeline, file security, admin dashboard, audit logs.

### Tasks

| # | Task | Details |
|---|------|---------|
| 7.1 | Upload pipeline | Validate → size → type → scan → moderate → store |
| 7.2 | Text moderation | Edge Function or third-party API for posts/chat |
| 7.3 | Image moderation | Safe search / classification on post and chat media |
| 7.4 | Moderation queue | Admin review for flagged content |
| 7.5 | Admin roles | `admin_users`, service-role only admin routes |
| 7.6 | Admin dashboard | Web app (Next.js or Supabase Studio extensions) or protected Expo web |
| 7.7 | User management | Suspend, restrict, view reports |
| 7.8 | Audit logs | Log admin actions |
| 7.9 | Community moderation | Community mod tools |
| 7.10 | Guidelines screen | In-app safety / prohibited content policy |

### Phase 7 checklist

- [ ] UGC passes moderation pipeline before publish
- [ ] Reports appear in admin queue
- [ ] Private area policy stated: illegal content prohibited everywhere
- [ ] Admin actions logged

---

## Phase 8 — Production hardening

**Goal:** Performance, offline, push reliability, monitoring, app store readiness.

### Tasks

| # | Task | Details |
|---|------|---------|
| 8.1 | Performance | Image optimization, list virtualization, query caching |
| 8.2 | Offline | Cache timetable, tasks, notes locally (AsyncStorage/SQLite) |
| 8.3 | Push notifications | Expo push tokens, Edge Function for social/chat alerts |
| 8.4 | Error handling | Global error boundary, retry logic, user-friendly messages |
| 8.5 | Analytics | Optional: PostHog or Expo Analytics |
| 8.6 | Crash monitoring | Sentry |
| 8.7 | Security audit | RLS review, penetration checklist, dependency audit |
| 8.8 | Privacy compliance | Privacy policy, data export/delete |
| 8.9 | EAS Build | Production iOS/Android builds |
| 8.10 | App store assets | Screenshots, description, age rating |

### Phase 8 checklist

- [x] App works on slow network (offline cache + banner)
- [x] Push deep-links when notification tapped
- [ ] Crash-free rate acceptable in TestFlight/internal testing (add Sentry when ready)
- [x] Privacy policy linked in app
- [x] Data export / account delete
- [x] EAS build profiles (`eas.json`)

## Remaining optional (not blocking)

- Native ML Kit / Edge Function OCR for timetable scans
- Sentry crash monitoring + PostHog analytics
- App store screenshots / age rating assets
- Full “this / future / all” series edit granularity beyond skip-next + delete series
- Dump remote schema into `20260813120000_initial_schema.sql` for fresh local resets

See also `doc/PHASE8_CHECKLIST.md`.

---

## 14. Complete screen inventory

### Authentication
- Splash, Welcome, Sign Up, Login, Verification, Password Recovery, Student Setup

### Main tabs
- Home, Community, Create, Chat, Profile

### Productivity
- Courses, Course Detail, Notes, Note Editor, Tasks, Task Detail, Calendar, Timetable, **Timetable Method Choice**, Timetable Manual Entry, Timetable Import, Timetable Scan, **Timetable Review**, Exams, Exam Detail, Study Timer, Progress, Goals

### Social
- Community (For You / Following / Friends), Create Post, Post Detail, Comments, Search, Discover People, Discover Communities, Student Profile, Followers, Following, Friend Requests, Friends

### Communities
- Community Detail, Members, Community Create

### Chat
- Chat List, Conversation, New Message, New Group, Group Detail, Media/Files

### Private (hidden routes)
- Private Auth, Private Home, Private Notes, Private Note Editor, Private Documents, Private Media, Private Journal, Private Goals, Personal Information

### Settings
- Profile Settings, Privacy, Security (trigger + PIN setup), Notifications, Appearance, Account, Blocked/Mute, Data & Storage, Safety Guidelines, About

### Admin (web or protected)
- Dashboard, Users, Reports, Moderation Queue, Communities, Audit Logs

---

## 15. Notifications strategy

| Type | Source | Channel |
|------|--------|---------|
| Lecture reminder | `timetable_entries` | Local scheduled (expo-notifications) |
| Task due | `tasks` | Local + push |
| Exam countdown | `exams` | Local + push |
| New follower | `follows` | Push via Edge Function |
| Friend request | `friend_requests` | Push |
| Like/comment | `post_*` | Push |
| New message | `messages` | Push + realtime |

Reschedule lecture notifications when timetable is edited or exception added.

---

## 16. Cross-school community model

### Community types

| Type | `school_id` | `join_policy` | Example |
|------|-------------|---------------|---------|
| School community | Set | `school_only` or `open` | "UNILAG Computer Science" |
| Cross-school topic | null | `open` | "Web Developers Nigeria" |
| Private group | null | `approval` | "Study Group CSC201" |

### Discovery filters

- All communities
- By school (browse other schools)
- By topic/tag
- Trending / recommended

### Connecting across schools

- View posts in open communities
- Follow members from any school
- Send friend request (if allowed by privacy)
- Message if not blocked and privacy permits

---

## 17. Security checklist

- [ ] RLS on every public table
- [ ] Service role key never in client
- [ ] Private bucket: no public access
- [ ] Signed URLs short TTL for private files
- [ ] PIN/pattern stored as KDF hash only
- [ ] JWT not used for private vault unlock (local only)
- [ ] Block overrides follow/friend/message
- [ ] `user_metadata` not used in RLS (use `app_metadata` or tables)
- [ ] File upload validation on client and server
- [ ] Rate limiting on auth and OCR endpoints

---

## 18. Testing strategy

| Layer | Approach |
|-------|----------|
| Unit | Parser (ICS, CSV, OCR text), recurrence engine, encryption helpers |
| Integration | Supabase RLS with test users |
| E2E | Detox or Maestro: auth, add task, manual timetable, confirm |
| Manual QA | All three timetable paths, private unlock, cross-school join |

### Critical test cases

1. Manual timetable → confirm → Home shows next class
2. Import CSV with errors → review → fix → confirm
3. Scan blurry image → rejected
4. Delete one occurrence → notification skipped that day
5. Private area: lock on background
6. Block user → cannot message or see friends-only content

---

## 19. Deployment checklist

- [ ] Supabase production project configured
- [ ] All migrations applied to production
- [ ] Storage buckets and policies set
- [ ] Edge Functions deployed
- [ ] EAS secrets configured
- [ ] App Store / Play Console listings
- [ ] Privacy policy and terms URLs live
- [ ] Push notification credentials (APNs, FCM)

---

## 20. Master completion checklist

### Foundation
- [ ] Phase 1 complete

### Academics
- [ ] Phase 2 complete
- [ ] Phase 3 complete (three timetable options live)

### Social
- [ ] Phase 4 complete
- [ ] Phase 5 complete (cross-school communities)

### Private & safety
- [ ] Phase 6 complete
- [ ] Phase 7 complete

### Launch
- [ ] Phase 8 complete
- [ ] App submitted to stores

---

## Appendix A — Timetable choice screen copy

**Heading:** Add your timetable  
**Subheading:** Choose how you'd like to set up your schedule.

1. **Scan Timetable** — Take a photo and we'll fill in your classes for you to review.  
2. **Manual Entry** — Type in your classes yourself.  
3. **Import File** — Upload a calendar (.ics) or spreadsheet (.csv) file.

**Footer:** You can review and edit everything before your schedule goes live.

---

## Appendix B — Suggested milestone timeline

| Milestone | Phases | Outcome |
|-----------|--------|---------|
| **M1 — Alpha** | 1–2 | Auth + academics |
| **M2 — Beta academic** | 3 | Full timetable (3 options) + Home |
| **M3 — Social beta** | 4–5 | Feed + chat + communities |
| **M4 — Private beta** | 6 | Vault |
| **M5 — RC** | 7–8 | Moderation + production |

---

## Appendix C — Key dependencies

```json
{
  "@supabase/supabase-js": "latest",
  "@tanstack/react-query": "latest",
  "expo-router": "latest",
  "expo-notifications": "latest",
  "expo-image-picker": "latest",
  "expo-document-picker": "latest",
  "expo-local-authentication": "latest",
  "expo-secure-store": "latest",
  "expo-crypto": "latest",
  "react-hook-form": "latest",
  "zod": "latest"
}
```

Add `ics` or `node-ical` for ICS parsing, and `@react-native-ml-kit/text-recognition` if using on-device OCR.

---

*Document version: 1.0 — Studly implementation plan*
