import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, AppStateStatus, StyleSheet, View } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { isAppLockSuppressed } from '@/lib/app-lock-gate';
import { authenticateWithBiometric, getBiometricSupport } from '@/lib/biometric';
import { clearBiometricSession } from '@/lib/biometric-auth';
import { fetchSecuritySettings, saveSecurityPreferences } from '@/services/security';
import { AppLockOverlay } from '@/components/security/AppLockOverlay';

type AppLockContextValue = {
  locked: boolean;
  appLockEnabled: boolean;
  biometricLabel: string;
  biometricAvailable: boolean;
  unlock: () => Promise<boolean>;
  unlockWithoutBiometric: () => void;
  /** Skip the post-login app-lock gate (user just proved password). */
  skipLockAfterPasswordAuth: () => void;
  lock: () => void;
  setAppLockEnabled: (enabled: boolean) => Promise<void>;
  refresh: () => Promise<void>;
};

const AppLockContext = createContext<AppLockContextValue | null>(null);

export function AppLockProvider({ children }: { children: React.ReactNode }) {
  const { user, session, persistBiometricLogin, refreshBiometricAvailability } = useAuth();
  const [locked, setLocked] = useState(false);
  const [appLockEnabled, setAppLockEnabledState] = useState(false);
  const [biometricLabel, setBiometricLabel] = useState('Fingerprint');
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const initialCheckDone = useRef(false);
  const skipLockOnce = useRef(false);

  const refresh = useCallback(async () => {
    const support = await getBiometricSupport();
    setBiometricLabel(support.label);
    setBiometricAvailable(support.available);
    if (user) {
      const settings = await fetchSecuritySettings(user.id);
      setAppLockEnabledState(settings.app_lock_enabled ?? false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!session) {
      setLocked(false);
      initialCheckDone.current = false;
    }
  }, [session]);

  useEffect(() => {
    if (!session || !user || initialCheckDone.current) return;
    initialCheckDone.current = true;

    // Password / biometric sign-in just succeeded — don't immediately re-lock.
    if (skipLockOnce.current) {
      skipLockOnce.current = false;
      setLocked(false);
      return;
    }

    fetchSecuritySettings(user.id).then((s) => {
      if (s.app_lock_enabled) setLocked(true);
    });
  }, [session, user]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (isAppLockSuppressed()) return;
      if (state === 'background' || state === 'inactive') {
        if (appLockEnabled) setLocked(true);
      }
    });
    return () => sub.remove();
  }, [appLockEnabled]);

  const unlock = useCallback(async () => {
    const ok = await authenticateWithBiometric('Unlock Studly');
    if (ok) setLocked(false);
    return ok;
  }, []);

  const unlockWithoutBiometric = useCallback(() => {
    setLocked(false);
  }, []);

  const skipLockAfterPasswordAuth = useCallback(() => {
    skipLockOnce.current = true;
    setLocked(false);
  }, []);

  const lock = useCallback(() => {
    if (appLockEnabled && !isAppLockSuppressed()) setLocked(true);
  }, [appLockEnabled]);

  const setAppLockEnabled = useCallback(
    async (enabled: boolean) => {
      if (!user) return;
      if (enabled) {
        const support = await getBiometricSupport();
        if (!support.available) throw new Error('Set up fingerprint or Face ID on your device first');
        const ok = await authenticateWithBiometric('Enable app lock');
        if (!ok) throw new Error('Authentication required to enable app lock');
        await persistBiometricLogin();
        await saveSecurityPreferences(user.id, {
          app_lock_enabled: true,
          biometric_login_enabled: true,
        });
      } else {
        await clearBiometricSession();
        await refreshBiometricAvailability();
        await saveSecurityPreferences(user.id, {
          app_lock_enabled: false,
          biometric_login_enabled: false,
        });
      }
      setAppLockEnabledState(enabled);
      if (!enabled) setLocked(false);
    },
    [user, persistBiometricLogin, refreshBiometricAvailability]
  );

  const value = useMemo(
    () => ({
      locked,
      appLockEnabled,
      biometricLabel,
      biometricAvailable,
      unlock,
      unlockWithoutBiometric,
      skipLockAfterPasswordAuth,
      lock,
      setAppLockEnabled,
      refresh,
    }),
    [
      locked,
      appLockEnabled,
      biometricLabel,
      biometricAvailable,
      unlock,
      unlockWithoutBiometric,
      skipLockAfterPasswordAuth,
      lock,
      setAppLockEnabled,
      refresh,
    ]
  );

  const showOverlay = !!session && locked && appLockEnabled;

  return (
    <AppLockContext.Provider value={value}>
      <View style={styles.root}>
        {children}
        {showOverlay ? (
          <AppLockOverlay
            onUnlock={unlock}
            onPasswordVerified={unlockWithoutBiometric}
            label={biometricLabel}
          />
        ) : null}
      </View>
    </AppLockContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});

export function useAppLock() {
  const ctx = useContext(AppLockContext);
  if (!ctx) throw new Error('useAppLock must be used within AppLockProvider');
  return ctx;
}

export function useOptionalAppLock() {
  return useContext(AppLockContext);
}
