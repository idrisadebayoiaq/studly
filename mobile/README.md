# Studly Mobile App

Academic productivity app (phases 1–20 complete). See `../doc/README.md`.

## Android package name (Firebase FCM)

```
com.studly.app
```

## Push notifications setup

### 1. Firebase (done)
- `google-services.json` is wired in `app.json` → `android.googleServicesFile`
- Admin SDK JSON must **not** be committed (in `.gitignore`)

### 2. Supabase secret (required for FCM remote push)

In Supabase Dashboard → Project Settings → Edge Functions → Secrets, add:

```
FIREBASE_SERVICE_ACCOUNT_JSON
```

Paste the **entire contents** of your Firebase Admin SDK JSON file as the value.

### 3. Scheduled reminders cron

Call `process-reminders` every minute via Supabase Cron or external scheduler:

```
POST https://lpreoomcsvwxdiozqcjk.supabase.co/functions/v1/process-reminders
Authorization: Bearer YOUR_SERVICE_ROLE_KEY
```

### 4. What sends notifications

| Event | Local (device) | Remote (FCM/Expo) |
|-------|----------------|-------------------|
| Task reminder | ✅ Scheduled on create | ✅ Via `scheduled_pushes` + cron |
| Exam reminder | ✅ Scheduled on create | ✅ Via `scheduled_pushes` + cron |
| Offline alert | ✅ Local when app opens offline | — |
| Social / chat / announcements | — | `send-push` edge function |

### 5. EAS project ID

Run `eas init` if needed and set the UUID in `app.json` → `extra.eas.projectId`.  
Profiles are in `eas.json` (`development`, `preview`, `production`).

```bash
npx eas build --profile development --platform android
npx eas build --profile production --platform android
```

## Run the app

```bash
cd mobile
npm install --legacy-peer-deps
npx expo start
```

For push, biometrics, and FCM on Android, use a **development build** (not Expo Go):

```bash
npx expo prebuild
npx expo run:android
```

## Media storage (hybrid)

- **Cloudinary** (signed uploads via Edge Functions): profile, banner, posts, community, chat images/videos
- **Supabase Storage**: private vault / academic documents (`private-files`)
- Client API: `uploadMedia` / `deleteMedia` / `getMediaUrl` in `services/storage`
- Secrets: only on Supabase Edge Function secrets — never in Expo `.env`

Edge Functions: `cloudinary-signature`, `cloudinary-destroy`

