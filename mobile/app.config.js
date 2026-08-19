const appJson = require('./app.base.json');

/** @type {import('expo/config').ExpoConfig} */
module.exports = () => {
  const expo = appJson.expo;
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  const sentryDsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

  const sentryPlugin = process.env.SENTRY_AUTH_TOKEN
    ? [
        [
          '@sentry/react-native/expo',
          {
            url: 'https://us.sentry.io/',
            organization: process.env.SENTRY_ORG || 'studly',
            project: process.env.SENTRY_PROJECT || 'studly',
          },
        ],
      ]
    : [];

  return {
    ...expo,
    android: {
      ...expo.android,
      googleServicesFile: process.env.GOOGLE_SERVICES_JSON || expo.android.googleServicesFile,
    },
    extra: {
      ...expo.extra,
      supabaseUrl,
      supabaseAnonKey,
      sentryDsn,
    },
    plugins: [...(expo.plugins ?? []), ...sentryPlugin],
  };
};
