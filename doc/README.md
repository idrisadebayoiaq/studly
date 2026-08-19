# STUDLY — Academic Transformation Documentation

This folder is the source of truth for transforming STUDLY into a professional
academic productivity and institution communication platform.

Product principle: **Academic life, organized.**

## Current status

All 20 phases are complete.

- Phase 1 — audit and planning: complete
- Phase 2 — reproducible database architecture + security gate: complete
  (see [11-phase2-exit-record.md](./11-phase2-exit-record.md))
- Phase 3 — authentication and roles: complete
  (see [12-phase3-exit-record.md](./12-phase3-exit-record.md))
- Phase 4 — institution and academic hierarchy: complete
  (see [13-phase4-exit-record.md](./13-phase4-exit-record.md))
- Phase 5 — student experience: complete
  (see [14-phase5-exit-record.md](./14-phase5-exit-record.md))
- Phase 6 — timetable and OCR: complete
  (see [15-phase6-exit-record.md](./15-phase6-exit-record.md))
- Phase 7 — courses and enrollment: complete
  (see [16-phase7-exit-record.md](./16-phase7-exit-record.md))
- Phase 8 — lecturer experience: complete
  (see [17-phase8-exit-record.md](./17-phase8-exit-record.md))
- Phase 9 — announcements and schedule changes: complete
  (see [18-phase9-exit-record.md](./18-phase9-exit-record.md))
- Phase 10 — study, planner, assignments and exams: complete
  (see [19-phase10-exit-record.md](./19-phase10-exit-record.md))
- Phase 11 — results, CGPA and academic journey: complete
  (see [20-phase11-exit-record.md](./20-phase11-exit-record.md))
- Phase 12 — finance, receipts and reports: complete
  (see [21-phase12-exit-record.md](./21-phase12-exit-record.md))
- Phase 13 — academic community and social retirement: complete
  (see [22-phase13-exit-record.md](./22-phase13-exit-record.md))
- Phase 14 — secret/private area hardening: complete
  (see [23-phase14-exit-record.md](./23-phase14-exit-record.md))
- Phase 15 — moderation and upload safety: complete
  (see [24-phase15-exit-record.md](./24-phase15-exit-record.md))
- Phase 16 — five-theme design system: complete
  (see [25-phase16-exit-record.md](./25-phase16-exit-record.md))
- Phase 17 — security and RLS audit: complete
  (see [26-phase17-exit-record.md](./26-phase17-exit-record.md))
- Phase 18 — performance and offline: complete
  (see [27-phase18-exit-record.md](./27-phase18-exit-record.md))
- Phase 19 — testing: complete
  (see [28-phase19-exit-record.md](./28-phase19-exit-record.md))
- Phase 20 — production preparation: complete
  (see [30-phase20-exit-record.md](./30-phase20-exit-record.md))

Social client routes and components were removed in the Phase 18 cleanup.

## Authoritative documents

1. [Architecture audit](./01-architecture-audit.md)
2. [Social removal matrix](./02-social-removal-matrix.md)
3. [Target data model](./03-target-data-model.md)
4. [Storage and media strategy](./04-storage-media-strategy.md)
5. [Security and RLS audit](./05-security-rls-audit.md)
6. [Navigation and UX specification](./06-navigation-ux-spec.md)
7. [Theme and brand specification](./07-theme-brand-spec.md)
8. [Twenty-phase implementation plan](./08-phase-implementation-plan.md)
9. [Migration runbook](./09-migration-runbook.md)
10. [Quality and release gates](./10-quality-release-gates.md)
11. [Phase 2 exit record](./11-phase2-exit-record.md)
12. [Phase 3 exit record](./12-phase3-exit-record.md)
13. [Phase 4 exit record](./13-phase4-exit-record.md)
14. [Phase 5 exit record](./14-phase5-exit-record.md)
15. [Phase 6 exit record](./15-phase6-exit-record.md)
16. [Phase 7 exit record](./16-phase7-exit-record.md)
17. [Phase 8 exit record](./17-phase8-exit-record.md)
18. [Phase 9 exit record](./18-phase9-exit-record.md)
19. [Phase 10 exit record](./19-phase10-exit-record.md)
20. [Phase 11 exit record](./20-phase11-exit-record.md)
21. [Phase 12 exit record](./21-phase12-exit-record.md)
22. [Phase 13 exit record](./22-phase13-exit-record.md)
23. [Phase 14 exit record](./23-phase14-exit-record.md)
24. [Phase 15 exit record](./24-phase15-exit-record.md)
25. [Phase 16 exit record](./25-phase16-exit-record.md)
26. [Phase 17 exit record](./26-phase17-exit-record.md)
27. [Phase 18 exit record](./27-phase18-exit-record.md)
28. [Phase 19 exit record](./28-phase19-exit-record.md)
29. [Store data safety](./29-store-data-safety.md)
30. [Phase 20 exit record](./30-phase20-exit-record.md)

## Legacy documents

The following files describe the previous social/student-ecosystem direction.
They are retained for history only and must not guide new implementation:

- [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md)
- [CLOUDINARY_STORAGE_PLAN.md](./CLOUDINARY_STORAGE_PLAN.md)
- [PHASE8_CHECKLIST.md](./PHASE8_CHECKLIST.md)

## Rules for implementation

1. Complete phases in order and satisfy each exit gate.
2. Do not trust role, institution, department, or course IDs supplied by clients.
3. Preserve Supabase Auth identities and working private academic data.
4. Transform chat and community into academic contexts.
5. Remove general social-media behavior only after dependencies and stored media
   are migrated or archived.
6. Never deploy schema changes that cannot be replayed from a clean database.
7. Every presented production action must work or be omitted.
