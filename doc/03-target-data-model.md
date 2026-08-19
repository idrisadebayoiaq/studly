# Target Academic Data Model

## Principles

1. A course code is not globally unique.
2. Academic authorization is membership-based and server-authoritative.
3. Shared official records and personal planner records are separate.
4. Verification state is explicit.
5. Institution boundaries are enforced by foreign keys and RLS.
6. Sensitive profile, result and finance data is private by default.
7. All sensitive administrative changes are audited.

## Hierarchy

```mermaid
flowchart TD
  Institution --> Faculty
  Faculty --> Department
  Department --> Programme
  Institution --> AcademicSession
  AcademicSession --> Semester
  Programme --> Level
  Course --> CourseOffering
  Institution --> CourseOffering
  AcademicSession --> CourseOffering
  Semester --> CourseOffering
  Programme --> CourseOffering
  Level --> CourseOffering
  CourseOffering --> ClassSection
  CourseOffering --> LecturerAssignment
  CourseOffering --> CourseEnrollment
```

## Identity and authorization

### `profiles`

Private identity/preferences only: user ID, name, avatar, phone, locale and
account status. Do not expose this base table broadly.

### `profile_affiliations`

Records a user’s relationship to an institution:

- user_id
- institution_id
- affiliation_type (`student`, `lecturer`, `staff`)
- status (`pending`, `verified`, `rejected`, `suspended`, `ended`)
- institution_identifier (protected)
- valid_from/valid_to
- verification metadata

### `role_assignments`

Supports multiple roles with scope:

- actor user
- role (`student`, `lecturer`, `course_representative`,
  `department_admin`, `faculty_admin`, `institution_admin`,
  `studly_super_admin`)
- institution/faculty/department/programme/course_offering scope
- granted_by, verification status, dates

Checks ensure the required scope exists for each role. Platform super-admin is
separate from institution administration.

## Institutions

Recommended tables:

- `institutions`
- `institution_requests`
- `faculties`
- `departments`
- `programmes`
- `levels`
- `academic_sessions`
- `semesters`

Canonical institution names require normalized uniqueness and review. Users
submit requests; they do not silently create trusted institutions.

## Courses

### `courses`

Catalog identity: owning institution/department, code, title, description,
credit units and active state. Unique within the proper catalog owner, not
globally.

### `course_offerings`

The authoritative teaching instance:

- course_id
- institution_id
- academic_session_id
- semester_id
- programme_id/department_id
- level_id
- section
- status
- capacity
- join policy

Recommended uniqueness:

```text
institution + course + session + semester + programme + level + section
```

### Enrollment and teaching

- `course_enrollments`
- `course_join_codes` (store only hash; expiration/use limits)
- `lecturer_assignments`
- `representative_assignments`

Joining validates institution affiliation and offering status server-side.

## Timetable and schedule changes

- `timetables`: a user’s view/configuration
- `timetable_events`: recurring official or personal events
- `timetable_event_exceptions`: cancellations/overrides
- `schedule_changes`: requested/published change with before/after data
- `schedule_change_recipients`: optional immutable delivery/audit snapshot

Official events reference a course offering. Personal events remain owner-only.
Publishing a schedule change must happen in one transaction and enqueue
notifications only for active enrollments.

## Assignments and exams

Use authoritative entities plus personal state:

- `assignments`
- `assignment_attachments`
- `student_assignment_state`
- `exams`
- `student_exam_state`

Fields include `source_type` and `verification_status` so personal records are
never presented as official.

## Materials, discussions and announcements

- `course_materials`
- `community_spaces`
- `community_memberships`
- `discussion_posts`
- `discussion_comments`
- `announcements`
- `announcement_targets`

`community_spaces.scope_type` supports course offering, programme, level,
department, faculty and institution. Space visibility never means cross-scope
access; RLS resolves eligibility.

Announcements record publisher role, scope, publication/expiry, status and
attachments. Official styling is driven by verified publisher authorization.

## Chat

- preserve `conversations`, `conversation_members`, `messages`,
  `message_media`, receipts/reactions/deletions
- add `context_type` and `context_id`
- course conversations derive membership from enrollment/teaching assignment
- direct chat requires an allowed academic relationship or recipient approval
- group admin cannot grant academic permissions

## Study and planner

Personal tables:

- `planner_tasks`
- `notes`
- `study_sessions`
- `study_goals`
- `revision_plans`
- `past_questions`

Personal records may reference a course offering but remain owner-only.

## Results and journey

- `result_sets`
- `result_items`
- `grading_scales`
- `academic_progressions`
- `academic_milestones`

Every result/progression records source:

- `student_entered`
- `institution_verified`

GPA/CGPA calculations use the grading scale associated with the institution or
result set. Verified state cannot be set by students.

## Finance and sharing

- `expenses`
- `expense_receipts`
- `funding_sources`
- `shared_reports`
- `sharing_permissions`
- `share_access_events`

Receipts are attachments, not proof of payment unless a real verifier says so.
Sharing uses opaque hashed tokens, expiration, revocation and recipient audit.

## Media, moderation and audit

`media_assets` remains the metadata source and adds:

- owner_id
- provider/location
- purpose
- bound entity
- detected MIME/size/hash
- moderation/scan status
- retention/deletion state

Use:

- `moderation_events`
- `reports`
- `audit_logs`

Audit records actor, action, target, scope, request/correlation ID, timestamp and
safe before/after metadata.

## RLS helper strategy

Place privileged helpers in an unexposed schema where possible:

- `private.current_user_has_role(...)`
- `private.is_enrolled(offering_id)`
- `private.teaches(offering_id)`
- `private.administers_department(department_id)`
- `private.can_read_announcement(announcement_id)`

Helpers derive identity from `auth.uid()`; public RPCs never accept actor IDs.

## Index requirements

At minimum:

- all foreign-key columns used in RLS joins
- active enrollments by user/offering
- lecturer assignments by user/offering
- role assignments by user/scope/status
- timetable events by offering/date
- assignments/exams by offering/due date
- announcements by scope/published date
- unread notifications by user
- messages by conversation/created_at
- expenses by user/date/category

Use partial indexes for active/pending/unread rows and confirm with `EXPLAIN`.

## Migration from current data

- `schools` → deduplicated institutions
- profile `school_id` → pending/verified affiliation according to evidence
- profile free-text department/level → mapped IDs or unresolved migration queue
- current personal courses remain personal until explicitly mapped
- current academic tables are empty live, reducing data migration complexity
- preserve user IDs, profiles, admin assignment, push tokens and private data
