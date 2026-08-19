# Navigation and Role-Specific UX

## Product rule

The app opens to the user’s next academic action, not a content feed.

## Global route strategy

After session establishment:

```text
not authenticated -> Auth
authenticated + onboarding incomplete -> Role onboarding
authenticated + pending lecturer verification -> Pending verification
authenticated + active role -> Role shell
suspended/restricted -> Restricted account flow
```

Users with multiple verified roles get a role switcher; the backend remains
authoritative for every action.

## Student navigation

Primary tabs:

1. Home
2. Courses
3. Planner
4. Study
5. Finance

Global access:

- Notifications
- Chat
- Academic Community
- Profile/Settings

### Student Home priority

1. greeting + academic context
2. current/next lecture and countdown
3. today’s timetable
4. schedule changes/official announcements
5. assignments and exams
6. study progress
7. finance summary
8. milestone/progression
9. contextual quick actions

Use progressive disclosure; do not place every feature on Home.

## Lecturer navigation

Primary tabs:

1. Home
2. Courses
3. Schedule
4. Communication
5. Profile

Home includes today’s teaching, enrolled counts, pending actions and quick
actions for announcement/schedule/material/assignment.

## Representative experience

Use Student navigation. Add controlled actions only within assigned course/class
contexts:

- draft/request announcement
- organize materials
- create study discussions
- help onboarding
- request timetable correction

Never expose grade, official schedule publication, finance, private documents or
lecturer verification controls.

## Administrative experience

Department/faculty/institution administration is primarily a future responsive
web client. Mobile provides:

- approval notifications
- verification decisions where policy allows
- scoped announcements
- overview and urgent actions

Both clients use the same backend/RLS.

## Academic Community

No global entertainment feed. Entry points:

- course offering
- programme/level
- department
- faculty/institution where permitted
- study group

Default view is “My spaces” and recent academic discussions. Discovery only
shows spaces the user is eligible to request/join.

## Chat

Chat is secondary, not a primary social destination for students. Conversation
types:

- direct academic chat
- course communication
- study group
- lecturer/course broadcast or discussion

Membership, privacy, blocking/reporting and moderation remain.

## Profiles

Student:

- name/photo
- verified institution/programme/department/level
- optional academic journey
- only explicitly shared results/progress

Lecturer:

- institution/faculty/department
- academic role
- assigned courses
- verification status

Remove followers, likes, popularity, post grids and entertainment identity.

## Onboarding

Student:

1. value proposition
2. account
3. institution search/request
4. faculty/department/programme/level
5. session/semester/student ID
6. courses/join codes
7. timetable method
8. reminder preferences
9. theme
10. finish at useful dashboard

Lecturer:

1. value proposition
2. account
3. institution/department
4. staff details
5. verification submission
6. notification/theme
7. pending or verified dashboard

## Settings information architecture

- Account
- Academic Profile
- Notifications
- Privacy & Security
- Finance
- Study
- Appearance
- Storage
- Data
- Support

The hidden area may be configured under security, but its existence must not be
advertised on Home.

## Empty and error states

Every screen supplies:

- concise state explanation
- relevant next action
- offline/stale indicator when applicable
- retry for recoverable failures

Never show raw Supabase/Postgres messages or internal IDs.

## Accessibility and responsive rules

- minimum 44×44 touch targets
- labels/roles/states for icon controls
- dynamic type throughout (no fixed `FontSize` bypass)
- safe-area aware full-screen surfaces
- reduced-motion support
- tablet content width/columns
- Android keyboard-safe forms
- screen-reader and keyboard focus order

## Migration sequence

1. Add role/onboarding gate.
2. Add new academic route groups while old routes remain.
3. Switch tabs by feature flag.
4. Migrate profile/settings/deep links.
5. Disable social entry points.
6. gracefully handle old notifications.
7. remove old routes only after route-reference scan passes.
