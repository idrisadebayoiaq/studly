import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import { supabase } from '@/lib/supabase';
import { queryClient } from '@/lib/query-client';
import { clearOfflineCache } from '@/lib/offline-cache';
import { purgeVaultSession, clearVaultLocalData } from '@/lib/private-vault';
import { unregisterCurrentPushTokens } from '@/lib/notifications';
import { getAuthRedirectUrl } from '@/lib/auth-redirect';
import {
  clearBiometricSession,
  getBiometricSessionEmail,
  hasBiometricSession,
  restoreSessionFromBiometric,
  saveBiometricSessionDirect,
} from '@/lib/biometric-auth';

type AuthContextType = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  biometricLoginAvailable: boolean;
  biometricLoginEmail: string | null;
  recoveryMode: boolean;
  signIn: (email: string, password: string, rememberBiometric?: boolean) => Promise<void>;
  signInWithBiometric: () => Promise<boolean>;
  signUp: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<{ requiresEmailConfirmation: boolean }>;
  resendVerificationEmail: (email: string) => Promise<void>;
  completePasswordRecovery: (password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshBiometricAvailability: () => Promise<void>;
  persistBiometricLogin: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useOptionalAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [biometricLoginAvailable, setBiometricLoginAvailable] = useState(false);
  const [biometricLoginEmail, setBiometricLoginEmail] = useState<string | null>(null);
  const [recoveryMode, setRecoveryMode] = useState(false);

  const refreshBiometricAvailability = useCallback(async () => {
    const available = await hasBiometricSession();
    setBiometricLoginAvailable(available);
    if (available) {
      setBiometricLoginEmail(await getBiometricSessionEmail());
    } else {
      setBiometricLoginEmail(null);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      setLoading(false);
    }).catch(() => {
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true);
      if (event === 'SIGNED_OUT') setRecoveryMode(false);
    });

    refreshBiometricAvailability();

    return () => listener.subscription.unsubscribe();
  }, [refreshBiometricAvailability]);

  useEffect(() => {
    const handleAuthUrl = async (url: string | null) => {
      if (!url) return;

      const [baseWithQuery, fragment = ''] = url.split('#');
      const query = baseWithQuery?.split('?')[1] ?? '';
      const params = new URLSearchParams([query, fragment].filter(Boolean).join('&'));
      const type = params.get('type');
      const code = params.get('code');
      const tokenHash = params.get('token_hash');
      const accessToken = params.get('access_token');
      const refreshToken = params.get('refresh_token');

      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) throw error;
      } else if (tokenHash && (type === 'recovery' || type === 'signup')) {
        const { error } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type,
        });
        if (error) throw error;
      } else if (accessToken && refreshToken) {
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (error) throw error;
      }

      if (type === 'recovery' || url.includes('reset-password')) {
        setRecoveryMode(true);
      }
    };

    Linking.getInitialURL().then((url) => handleAuthUrl(url).catch(() => {}));
    const subscription = Linking.addEventListener('url', ({ url }) => {
      handleAuthUrl(url).catch(() => {});
    });
    return () => subscription.remove();
  }, []);

  const persistBiometricLogin = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const s = data.session;
    if (!s?.refresh_token || !s.access_token || !s.user.email) return;
    await saveBiometricSessionDirect(
      { refresh_token: s.refresh_token, access_token: s.access_token },
      s.user.email
    );
    await refreshBiometricAvailability();
  }, [refreshBiometricAvailability]);

  const signIn = async (email: string, password: string, rememberBiometric = false) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (rememberBiometric && data.session?.refresh_token && data.session.access_token) {
      await saveBiometricSessionDirect(
        { refresh_token: data.session.refresh_token, access_token: data.session.access_token },
        email
      );
      await refreshBiometricAvailability();
    }
  };

  const signInWithBiometric = async (): Promise<boolean> => {
    const ok = await restoreSessionFromBiometric();
    if (ok) {
      const { data } = await supabase.auth.getSession();
      setSession(data.session);
    }
    return ok;
  };

  const signUp = async (email: string, password: string, displayName: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName },
        emailRedirectTo: getAuthRedirectUrl('/verify-email'),
      },
    });
    if (error) throw error;

    return { requiresEmailConfirmation: !data.session };
  };

  const resendVerificationEmail = async (email: string) => {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: getAuthRedirectUrl('/verify-email') },
    });
    if (error) throw error;
  };

  const completePasswordRecovery = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    setRecoveryMode(false);
  };

  const signOut = async () => {
    const userId = session?.user.id;
    if (userId) {
      await unregisterCurrentPushTokens(userId).catch(() => {});
    }
    await Promise.allSettled([
      Platform.OS === 'web'
        ? Promise.resolve()
        : Notifications.cancelAllScheduledNotificationsAsync(),
      Platform.OS === 'web' ? Promise.resolve() : Notifications.dismissAllNotificationsAsync(),
      clearOfflineCache(),
      userId ? clearVaultLocalData(userId) : purgeVaultSession(),
    ]);
    await clearBiometricSession();
    queryClient.clear();
    await refreshBiometricAvailability();
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) throw error;
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        loading,
        biometricLoginAvailable,
        biometricLoginEmail,
        recoveryMode,
        signIn,
        signInWithBiometric,
        signUp,
        resendVerificationEmail,
        completePasswordRecovery,
        signOut,
        refreshBiometricAvailability,
        persistBiometricLogin,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
