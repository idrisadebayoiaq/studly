# Store data safety / privacy form

Use this when filling Google Play Data safety and Apple App Privacy.

## Data collected

| Category | Data | Purpose | Linked to identity | Optional |
|---|---|---|---|---|
| Account | Email, display name, username | Account | Yes | Required |
| Academic | School, department, course level, affiliations | Academic access | Yes | Required for features |
| User content | Notes, tasks, messages, timetable, results entered by user | App functionality | Yes | User-created |
| Private vault | Encrypted blobs only | Private storage | Yes | Optional |
| Device | Push token | Notifications | Yes | Optional (can disable) |
| Diagnostics | Crash reports (Sentry, when DSN is set) | Stability | No (anonymized when possible) | Optional |

## Data not collected

- Advertising ID
- Precise location
- Contacts uploaded in raw form (hashed identifiers only if user opts in)
- Payment card numbers (finance is local budgeting, not card processing)

## Sharing

Data is not sold. Third-party processors: Supabase (hosting/auth/db/storage), Expo/EAS (builds), Sentry (crashes, if enabled).

## Security

- Auth sessions in Expo SecureStore
- Row-level security on Postgres
- Private vault encrypted on-device before upload
