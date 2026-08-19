# DEPRECATED — Previous Phase 8 Checklist

> Historical reference only. Use
> [10-quality-release-gates.md](./10-quality-release-gates.md) and the current
> twenty-phase plan.

# Phase 8 — Security & production checklist

Use this before App Store / Play Store release.

## RLS & data

- [ ] Every public table has RLS enabled
- [ ] Service role key never shipped in the mobile app
- [ ] Private storage bucket has no public read
- [ ] Signed URLs used for private files
- [ ] Admin permissions enforced in UI + RLS helpers (`is_studly_admin`)

## Auth & sessions

- [ ] Biometric session cleared on sign-out
- [ ] App lock does not re-prompt password while session is valid
- [ ] Suspended users see lock screen + appeal only
- [ ] Account delete removes auth user (`delete_own_account`)

## Dependencies

```bash
cd mobile
npm audit
npx expo-doctor
```

## Builds

```bash
npx eas build --profile preview --platform android
npx eas build --profile production --platform android
```

## Optional next

- Sentry (`sentry-expo`) for crash monitoring
- PostHog / Expo Analytics for product metrics
- Store listing screenshots + age rating questionnaire
