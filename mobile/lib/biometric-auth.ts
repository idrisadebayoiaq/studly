import { supabase } from '@/lib/supabase';
import { authenticateWithBiometric } from '@/lib/biometric';
import { deleteSecureItem, getSecureItem, setSecureItem } from '@/lib/secure-storage';

const BIOMETRIC_SESSION_KEY = 'studly_biometric_session';

type StoredSession = {
  refresh_token: string;
  access_token: string;
  email: string;
};

/**
 * Persist tokens for fingerprint login.
 * Intentionally does NOT use SecureStore.requireAuthentication — that would prompt
 * on every password sign-in when refreshing tokens. Biometric gate happens on read.
 */
export async function saveBiometricSessionDirect(
  session: { refresh_token: string; access_token: string },
  email: string
) {
  const payload: StoredSession = {
    refresh_token: session.refresh_token,
    access_token: session.access_token,
    email,
  };
  // Clear any legacy item that required SecureStore biometric on write/read.
  try {
    await deleteSecureItem(BIOMETRIC_SESSION_KEY);
  } catch {
    /* ignore */
  }
  await setSecureItem(BIOMETRIC_SESSION_KEY, JSON.stringify(payload));
}

export async function loadBiometricSession(): Promise<StoredSession | null> {
  try {
    const ok = await authenticateWithBiometric('Sign in to Studly');
    if (!ok) return null;

    const raw = await getSecureItem(BIOMETRIC_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

export async function hasBiometricSession(): Promise<boolean> {
  try {
    const raw = await getSecureItem(BIOMETRIC_SESSION_KEY);
    return !!raw;
  } catch {
    return false;
  }
}

export async function getBiometricSessionEmail(): Promise<string | null> {
  try {
    const raw = await getSecureItem(BIOMETRIC_SESSION_KEY);
    if (!raw) return null;
    return (JSON.parse(raw) as StoredSession).email;
  } catch {
    return null;
  }
}

export async function clearBiometricSession() {
  try {
    await deleteSecureItem(BIOMETRIC_SESSION_KEY);
  } catch {
    // ignore
  }
}

export async function restoreSessionFromBiometric(): Promise<boolean> {
  const stored = await loadBiometricSession();
  if (!stored) return false;

  const { data, error } = await supabase.auth.setSession({
    refresh_token: stored.refresh_token,
    access_token: stored.access_token,
  });
  return !error && !!data.session;
}
