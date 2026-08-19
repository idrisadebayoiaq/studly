# Phase 20 Exit Record — Production Preparation

Date: 2026-08-19

## Delivered

### Crash reporting
- Added `lib/sentry.ts`. Initialization is a no-op unless `EXPO_PUBLIC_SENTRY_DSN` is set.
- Root layout calls `initSentry()` on startup.
- `AppErrorBoundary` reports caught errors through `captureException`.
- `@sentry/react-native` is loaded with `require()` so the app still builds if the package is not installed yet.
- `.env.example` documents `EXPO_PUBLIC_SENTRY_DSN`.

### Legal and support
- `app/settings/terms.tsx` — Terms of Service.
- `app/settings/privacy.tsx` — Privacy Policy (social wording removed).
- `app/settings/support.tsx` — support contact page.
- Settings index links Terms, Privacy, Support, and About.
- About screen lists academic product capabilities (no social feed).

### Store preparation
- `app.base.json` includes iOS usage strings and `privacyManifests` for UserDefaults, file timestamps, and disk space APIs.
- `eas.json` already has development / preview / production profiles (APK vs app-bundle).
- Data safety form notes: [29-store-data-safety.md](./29-store-data-safety.md).

### Dependency triage
- Jest, Testing Library, and jest-expo added to `package.json` `devDependencies`.
- `npm install` for those packages hung in this environment (no registry output after several minutes). Treat as a local follow-up:
  1. Run `npm install` in `mobile/`.
  2. Run `npx expo-doctor`.
  3. Run `npm audit` and triage high/critical issues.
  4. Install `@sentry/react-native` with `npx expo install @sentry/react-native` so native source maps work on EAS.
- `expo-video` remains in the project for chat/media; it is no longer used by social reels.

### Social remnant cleanup (this phase)
- `ProfileHeader` no longer shows followers/friends/posts or Follow/Add Friend.
- Dead `ProfileTabs` component removed.

## Remaining operator steps before store submit
- Enable leaked password protection in the Supabase Auth dashboard.
- Set `EXPO_PUBLIC_SENTRY_DSN` in EAS secrets.
- Complete Play / App Store privacy questionnaires using doc 29.
- Confirm signed EAS production artifacts (`eas build --profile production`).

## Exit decision

Production prep is in the codebase. Legal pages, privacy manifest, crash hook, and store docs are present. Dependency install/audit must be completed on a machine with a working npm registry. Phase 20 is complete as an implementation phase.
