import { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import 'react-native-gesture-handler';
import 'react-native-reanimated';

import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { AppLockProvider } from '@/contexts/AppLockContext';
import { PrivateVaultProvider } from '@/contexts/PrivateVaultContext';
import { ThemeProvider, useTheme } from '@/contexts/ThemeContext';
import { RoleProvider, useRoles } from '@/contexts/RoleContext';
import { ActionMessageProvider } from '@/contexts/ActionMessageContext';
import { ConfirmDialogProvider } from '@/contexts/ConfirmDialogContext';

import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { AppErrorBoundary } from '@/components/ui/AppErrorBoundary';
import { OfflineBanner } from '@/components/ui/OfflineBanner';
import { SuspendedOverlay } from '@/components/account/SuspendedOverlay';
import { AppShell } from '@/components/layout/AppShell';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useOfflineNotification } from '@/hooks/useOfflineNotification';
import { useAccountStatus } from '@/hooks/useAccountStatus';
import { queryClient } from '@/lib/query-client';
import { initSentry, Sentry } from '@/lib/sentry';

initSentry();

export { ErrorBoundary } from 'expo-router';

try {
  SplashScreen.preventAutoHideAsync();
} catch {
  // Web and some hosts do not implement a native splash screen.
}

function AppStack({ colors }: { colors: { background: string } }) {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="community" />
      <Stack.Screen name="courses" />
      <Stack.Screen name="tasks" />
      <Stack.Screen name="assignments" />
      <Stack.Screen name="notes" />
      <Stack.Screen name="exams" />
      <Stack.Screen name="goals" />
      <Stack.Screen name="revision" />
      <Stack.Screen name="past-questions" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="settings" />
      <Stack.Screen name="institutions" />
      <Stack.Screen name="academic-admin" />
      <Stack.Screen name="lecturer" />
      <Stack.Screen name="academic-announcements" />
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="announcements" options={{ headerShown: false }} />
      <Stack.Screen name="timetable" />
      <Stack.Screen name="study" options={{ headerShown: false }} />
      <Stack.Screen name="progress" options={{ headerShown: false }} />
      <Stack.Screen name="results" options={{ headerShown: false }} />
      <Stack.Screen name="finance" options={{ headerShown: false }} />
      <Stack.Screen name="academic-community" options={{ headerShown: false }} />
      <Stack.Screen name="calendar" options={{ headerShown: false }} />
      <Stack.Screen name="user" options={{ headerShown: false }} />
      <Stack.Screen name="chat" options={{ headerShown: false }} />
      <Stack.Screen name="private" options={{ headerShown: false }} />
      <Stack.Screen name="admin" options={{ headerShown: false }} />
    </Stack>
  );
}

function AuthGate() {
  const { session, loading, recoveryMode } = useAuth();
  const { colors, isDark } = useTheme();
  const segments = useSegments();
  const router = useRouter();
  const { profile, isBlocked, loading: statusLoading } = useAccountStatus();
  const { roles, affiliations, loading: accessLoading } = useRoles();
  usePushNotifications();
  useOfflineNotification();

  useEffect(() => {
    if (loading || (session && accessLoading)) return;
    const inAuth = segments[0] === '(auth)';
    const authRoute = (segments as string[])[1];
    const onResetPassword = inAuth && authRoute === 'reset-password';
    const onVerifyEmail = inAuth && authRoute === 'verify-email';
    const emailVerified = Boolean(session?.user.email_confirmed_at);
    const hasAcademicAccess =
      roles.length > 0 || affiliations.some((item) => item.status === 'verified');
    const inAcademicSetup =
      segments[0] === 'onboarding' ||
      segments[0] === 'institutions' ||
      (segments[0] === 'settings' && (segments as string[])[1] === 'academic-access');

    if (!session && !inAuth) router.replace('/(auth)/welcome');
    else if (session && recoveryMode && !onResetPassword) {
      router.replace('/(auth)/reset-password');
    } else if (session && !emailVerified && !onVerifyEmail) {
      router.replace('/(auth)/verify-email');
    } else if (session && emailVerified && !hasAcademicAccess && !inAcademicSetup) {
      router.replace('/onboarding/academic');
    } else if (session && hasAcademicAccess && segments[0] === 'onboarding') {
      router.replace('/(tabs)');
    } else if (session && inAuth && !onResetPassword && !onVerifyEmail) {
      router.replace('/(tabs)');
    }
  }, [session, loading, recoveryMode, accessLoading, roles, affiliations, segments, router]);

  if (loading || (session && (statusLoading || accessLoading))) return <LoadingScreen />;

  const onAppealRoute =
    segments[0] === 'settings' && (segments as string[])[1] === 'appeal';

  const inAuth = segments[0] === '(auth)';
  const showDesktopShell = Boolean(session) && !inAuth;

  return (
    <View style={styles.flex}>
      <OfflineBanner />
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {showDesktopShell ? (
        <AppShell>
          <AppStack colors={colors} />
        </AppShell>
      ) : (
        <AppStack colors={colors} />
      )}
      {session && isBlocked && !onAppealRoute && profile ? (
        <SuspendedOverlay
          accountStatus={profile.account_status ?? 'suspended'}
          banReason={profile.ban_reason}
          bannedUntil={profile.banned_until}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});


function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [loaded]);

  if (!loaded) return null;

  return (
    <AppErrorBoundary onReset={() => queryClient.clear()}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RoleProvider>
            <ThemeProvider>
              <ActionMessageProvider>
                <ConfirmDialogProvider>
                    <PrivateVaultProvider>
                      <AppLockProvider>
                        <AuthGate />
                      </AppLockProvider>
                    </PrivateVaultProvider>
                </ConfirmDialogProvider>
              </ActionMessageProvider>
            </ThemeProvider>
          </RoleProvider>
        </AuthProvider>
      </QueryClientProvider>
    </AppErrorBoundary>
  );
}

export default Sentry.wrap(RootLayout);
