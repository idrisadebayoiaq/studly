type SentryApi = {
  init: (opts: Record<string, unknown>) => void;
  captureException: (error: unknown, extra?: Record<string, unknown>) => void;
  wrap: <T>(component: T) => T;
};

function loadSentry(): SentryApi | null {
  try {
    return require('@sentry/react-native') as SentryApi;
  } catch {
    return null;
  }
}

const sentrySdk = loadSentry();
const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

export function initSentry() {
  if (!dsn || !sentrySdk) return;
  try {
    sentrySdk.init({
      dsn,
      sendDefaultPii: false,
      enableAutoSessionTracking: true,
      tracesSampleRate: __DEV__ ? 1 : 0.2,
      environment: __DEV__ ? 'development' : 'production',
      enabled: true,
    });
  } catch (error) {
    console.warn('Sentry init skipped', error);
  }
}

export function captureException(error: unknown, context?: Record<string, unknown>) {
  if (!dsn || !sentrySdk) return;
  sentrySdk.captureException(error, { extra: context });
}

export const Sentry: SentryApi = sentrySdk ?? {
  init: () => {},
  captureException: () => {},
  wrap: (component) => component,
};
