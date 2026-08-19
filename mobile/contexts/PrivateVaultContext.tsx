import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { isAppLockSuppressed } from '@/lib/app-lock-gate';
import { getBiometricSupport } from '@/lib/biometric';
import { supabase } from '@/lib/supabase';
import { CURRENT_KDF, KDF_V1 } from '@/lib/vault-crypto';
import {
  clearVaultBiometricKey,
  hasVaultBiometricKey,
  loadVaultKeyWithBiometric,
  saveVaultKeyForBiometric,
} from '@/lib/biometric-vault';
import { createStoredHash, deriveKeyFromSecretAsync, deriveVerifierHash } from '@/lib/encryption';
import {
  clearDecryptedPrivateQueries,
  generateVaultMasterKey,
  getLockoutDelayMs,
  getLockoutRemainingMs,
  getSessionKey,
  getUnlockedAt,
  getVaultSalt,
  isLockedOut,
  isVaultUnlocked,
  loadVaultMasterKey,
  lockVault,
  purgePrivateFileCache,
  patternToSecret,
  saveVaultMasterKey,
  setSessionKey,
  setVaultSalt,
  touchVaultActivity,
} from '@/lib/private-vault';
import {
  attemptSecurityAnswer,
  attemptVaultUnlock,
  fetchSecuritySettings,
  isVaultConfigured,
  resetVaultCredentialsWithAnswer,
  saveSecurityPreferences,
  setVaultSecurityQuestion,
  setupVaultCredentials,
  updateVaultCredentials,
} from '@/services/security';
import type { SecuritySettings } from '@/types/private';

export type VaultCredentialMethod = 'pin' | 'pattern';

type PrivateVaultContextValue = {
  settings: SecuritySettings | null;
  loading: boolean;
  unlocked: boolean;
  vaultConfigured: boolean;
  hasPin: boolean;
  hasPattern: boolean;
  hasSecurityQuestion: boolean;
  lockoutRemainingMs: number;
  biometricLabel: string;
  vaultBiometricAvailable: boolean;
  refreshSettings: () => Promise<void>;
  setupVault: (opts: {
    method: VaultCredentialMethod;
    credential: string;
    confirm: string;
    securityQuestion: string;
    securityAnswer: string;
  }) => Promise<void>;
  /** @deprecated prefer setupVault */
  setupPin: (pin: string, confirmPin: string) => Promise<void>;
  unlockWithPin: (pin: string) => Promise<boolean>;
  unlockWithPattern: (cells: number[]) => Promise<boolean>;
  unlockWithBiometric: () => Promise<boolean>;
  changeCredential: (opts: {
    method: VaultCredentialMethod;
    credential: string;
    confirm: string;
  }) => Promise<void>;
  setSecurityQuestion: (question: string, answer: string) => Promise<void>;
  bootstrapSecurityQuestion: (opts: {
    accountPassword: string;
    question: string;
    answer: string;
  }) => Promise<void>;
  verifySecurityAnswer: (answer: string) => Promise<boolean>;
  resetCredentialWithSecurityAnswer: (opts: {
    answer: string;
    method: VaultCredentialMethod;
    credential: string;
    confirm: string;
  }) => Promise<void>;
  enableVaultBiometric: () => Promise<boolean>;
  disableVaultBiometric: () => Promise<void>;
  lock: () => void;
  touchActivity: () => void;
};

const PrivateVaultContext = createContext<PrivateVaultContextValue | null>(null);

function normalizeAnswer(answer: string) {
  return answer.trim().toLowerCase().replace(/\s+/g, ' ');
}

async function persistBiometricKey(userId: string, key: Uint8Array) {
  await saveVaultKeyForBiometric(userId, key);
}

async function resolveMasterKey(
  userId: string,
  legacySecret: string,
  legacySaltHint: string | null
): Promise<Uint8Array> {
  const existing = await loadVaultMasterKey(userId);
  if (existing) return existing;

  const salt = (await getVaultSalt(userId)) ?? legacySaltHint;
  if (!salt) throw new Error('Vault key missing. Re-set your private area credentials.');
  const derived = await deriveKeyFromSecretAsync(legacySecret, salt, KDF_V1);
  await saveVaultMasterKey(userId, derived);
  return derived;
}

export function PrivateVaultProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [settings, setSettings] = useState<SecuritySettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [unlocked, setUnlocked] = useState(false);
  const [vaultConfigured, setVaultConfigured] = useState(false);
  const [biometricLabel, setBiometricLabel] = useState('Fingerprint');
  const [vaultBiometricAvailable, setVaultBiometricAvailable] = useState(false);

  const refreshSettings = useCallback(async () => {
    if (!user) return;
    const support = await getBiometricSupport();
    setBiometricLabel(support.label);
    const s = await fetchSecuritySettings(user.id);
    setSettings(s);
    setVaultConfigured(!!s.vault_enabled && (s.has_pin || s.has_pattern));
    const hasKey = s.biometric_enabled ? await hasVaultBiometricKey(user.id) : false;
    setVaultBiometricAvailable(support.available && hasKey);
  }, [user]);

  useEffect(() => {
    if (!user) {
      setSettings(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    refreshSettings().finally(() => setLoading(false));
  }, [user, refreshSettings]);

  useEffect(() => {
    setUnlocked(isVaultUnlocked());
  }, [settings]);

  const applyUnlockedKey = useCallback(
    async (key: Uint8Array, persistBio: boolean) => {
      setSessionKey(key);
      setUnlocked(true);
      if (persistBio && user && settings?.biometric_enabled) {
        await persistBiometricKey(user.id, key);
        setVaultBiometricAvailable(true);
      }
    },
    [user, settings?.biometric_enabled]
  );

  const setupVault = useCallback(
    async (opts: {
      method: VaultCredentialMethod;
      credential: string;
      confirm: string;
      securityQuestion: string;
      securityAnswer: string;
    }) => {
      if (!user) throw new Error('Not signed in');
      if (opts.method === 'pin') {
        if (opts.credential.length < 4) throw new Error('PIN must be at least 4 digits');
        if (!/^\d+$/.test(opts.credential)) throw new Error('PIN must be digits only');
      } else if (opts.credential.split('-').length < 4) {
        throw new Error('Pattern must connect at least 4 dots');
      }
      if (opts.credential !== opts.confirm) throw new Error('Credentials do not match');
      if (!opts.securityQuestion.trim()) throw new Error('Choose a security question');
      if (normalizeAnswer(opts.securityAnswer).length < 2) throw new Error('Answer is too short');

      const credentialHash = await createStoredHash(opts.credential, CURRENT_KDF);
      const answerHash = await createStoredHash(normalizeAnswer(opts.securityAnswer), CURRENT_KDF);
      const salt = credentialHash.split(':')[0]!;
      await setVaultSalt(user.id, salt);

      const master = generateVaultMasterKey();
      await saveVaultMasterKey(user.id, master);

      await setupVaultCredentials(user.id, {
        method: opts.method,
        credentialHash,
        securityQuestion: opts.securityQuestion.trim(),
        securityAnswerHash: answerHash,
        kdfParams: CURRENT_KDF,
      });

      await applyUnlockedKey(master, false);
      await refreshSettings();
    },
    [user, refreshSettings, applyUnlockedKey]
  );

  const setupPin = useCallback(
    async (pin: string, confirmPin: string) => {
      await setupVault({
        method: 'pin',
        credential: pin,
        confirm: confirmPin,
        securityQuestion: 'What city were you born in?',
        securityAnswer: 'legacy',
      });
    },
    [setupVault]
  );

  const unlockWithSecret = useCallback(
    async (method: VaultCredentialMethod, secret: string): Promise<boolean> => {
      if (!user || !settings) return false;
      if (isLockedOut(settings.lockout_until)) return false;

      const salt = method === 'pin' ? settings.pin_salt : settings.pattern_salt;
      if (!salt) return false;

      const delay = getLockoutDelayMs(settings.failed_attempts);
      if (delay > 0) await new Promise((r) => setTimeout(r, delay));

      const derivedHash = await deriveVerifierHash(secret, salt, settings.kdf_params);
      const result = await attemptVaultUnlock(method, derivedHash);
      setSettings(result.settings);
      if (!result.ok) return false;

      if (result.settings.kdf_params.version < 2) {
        const upgraded = await createStoredHash(secret, CURRENT_KDF);
        const updated = await updateVaultCredentials({
          method,
          credentialHash: upgraded,
          kdfParams: CURRENT_KDF,
        });
        setSettings(updated);
      }

      const key = await resolveMasterKey(user.id, secret, salt);
      await applyUnlockedKey(key, true);
      return true;
    },
    [user, settings, applyUnlockedKey]
  );

  const unlockWithPin = useCallback(
    async (pin: string) => unlockWithSecret('pin', pin),
    [unlockWithSecret]
  );

  const unlockWithPattern = useCallback(
    async (cells: number[]) => unlockWithSecret('pattern', patternToSecret(cells)),
    [unlockWithSecret]
  );

  const unlockWithBiometric = useCallback(async (): Promise<boolean> => {
    if (!user || !settings?.biometric_enabled) return false;
    const key = await loadVaultKeyWithBiometric(user.id);
    if (!key) return false;
    setSessionKey(key);
    setUnlocked(true);
    return true;
  }, [user, settings?.biometric_enabled]);

  const changeCredential = useCallback(
    async (opts: { method: VaultCredentialMethod; credential: string; confirm: string }) => {
      if (!user) throw new Error('Not signed in');
      if (!getSessionKey()) throw new Error('Unlock private area first');
      if (opts.credential !== opts.confirm) throw new Error('Credentials do not match');
      if (opts.method === 'pin') {
        if (opts.credential.length < 4) throw new Error('PIN must be at least 4 digits');
      } else if (opts.credential.split('-').length < 4) {
        throw new Error('Pattern must connect at least 4 dots');
      }

      const hash = await createStoredHash(opts.credential, CURRENT_KDF);
      await updateVaultCredentials({
        method: opts.method,
        credentialHash: hash,
        kdfParams: CURRENT_KDF,
      });
      await refreshSettings();
    },
    [user, refreshSettings]
  );

  const setSecurityQuestion = useCallback(
    async (question: string, answer: string) => {
      if (!user) throw new Error('Not signed in');
      if (!getSessionKey()) throw new Error('Unlock private area first');
      if (!question.trim()) throw new Error('Choose a security question');
      if (normalizeAnswer(answer).length < 2) throw new Error('Answer is too short');
      const answerHash = await createStoredHash(normalizeAnswer(answer), CURRENT_KDF);
      await setVaultSecurityQuestion(question.trim(), answerHash);
      await refreshSettings();
    },
    [user, refreshSettings]
  );

  const bootstrapSecurityQuestion = useCallback(
    async (opts: { accountPassword: string; question: string; answer: string }) => {
      if (!user?.email) throw new Error('Not signed in');
      if (!opts.question.trim()) throw new Error('Choose a security question');
      if (normalizeAnswer(opts.answer).length < 2) throw new Error('Answer is too short');

      const { error } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: opts.accountPassword,
      });
      if (error) throw new Error('Incorrect account password');

      const answerHash = await createStoredHash(normalizeAnswer(opts.answer), CURRENT_KDF);
      await setVaultSecurityQuestion(opts.question.trim(), answerHash);
      await refreshSettings();
    },
    [user, refreshSettings]
  );

  const verifySecurityAnswer = useCallback(
    async (answer: string) => {
      if (!settings?.security_answer_salt) return false;
      const derived = await deriveVerifierHash(
        normalizeAnswer(answer),
        settings.security_answer_salt,
        settings.kdf_params
      );
      return attemptSecurityAnswer(derived);
    },
    [settings]
  );

  const resetCredentialWithSecurityAnswer = useCallback(
    async (opts: {
      answer: string;
      method: VaultCredentialMethod;
      credential: string;
      confirm: string;
    }) => {
      if (!user || !settings?.security_answer_salt) {
        throw new Error('Security question is not set up');
      }
      if (opts.credential !== opts.confirm) throw new Error('Credentials do not match');
      if (opts.method === 'pin' && opts.credential.length < 4) {
        throw new Error('PIN must be at least 4 digits');
      }
      if (opts.method === 'pattern' && opts.credential.split('-').length < 4) {
        throw new Error('Pattern must connect at least 4 dots');
      }

      const answerDerived = await deriveVerifierHash(
        normalizeAnswer(opts.answer),
        settings.security_answer_salt,
        settings.kdf_params
      );
      const hash = await createStoredHash(opts.credential, CURRENT_KDF);
      await resetVaultCredentialsWithAnswer({
        answerDerivedHash: answerDerived,
        method: opts.method,
        credentialHash: hash,
        kdfParams: CURRENT_KDF,
      });

      let master = await loadVaultMasterKey(user.id);
      if (!master) {
        master = generateVaultMasterKey();
        await saveVaultMasterKey(user.id, master);
      }

      await applyUnlockedKey(master, false);
      await clearVaultBiometricKey(user.id);
      await saveSecurityPreferences(user.id, { biometric_enabled: false });
      await refreshSettings();
    },
    [user, settings, applyUnlockedKey, refreshSettings]
  );

  const enableVaultBiometric = useCallback(async (): Promise<boolean> => {
    if (!user) return false;
    const support = await getBiometricSupport();
    if (!support.available) return false;

    const key = getSessionKey();
    if (!key) return false;

    await persistBiometricKey(user.id, key);
    await saveSecurityPreferences(user.id, { biometric_enabled: true });
    await refreshSettings();
    return true;
  }, [user, refreshSettings]);

  const disableVaultBiometric = useCallback(async () => {
    if (!user) return;
    await clearVaultBiometricKey(user.id);
    await saveSecurityPreferences(user.id, { biometric_enabled: false });
    setVaultBiometricAvailable(false);
    await refreshSettings();
  }, [user, refreshSettings]);

  const lock = useCallback(() => {
    lockVault();
    clearDecryptedPrivateQueries();
    void purgePrivateFileCache();
    setUnlocked(false);
  }, []);

  const touchActivity = useCallback(() => {
    touchVaultActivity();
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (isAppLockSuppressed()) return;
      if (state === 'background' || state === 'inactive') lock();
    });
    return () => sub.remove();
  }, [lock]);

  useEffect(() => {
    if (!unlocked || !settings) return;
    const interval = setInterval(() => {
      const key = getSessionKey();
      if (!key) return;
      const at = getUnlockedAt();
      if (at && Date.now() - at > settings.auto_lock_seconds * 1000) lock();
    }, 5000);
    return () => clearInterval(interval);
  }, [unlocked, settings, lock]);

  const lockoutRemainingMs = settings ? getLockoutRemainingMs(settings.lockout_until) : 0;
  const hasPin = !!settings?.has_pin;
  const hasPattern = !!settings?.has_pattern;
  const hasSecurityQuestion = !!settings?.has_security_question;

  const value = useMemo(
    () => ({
      settings,
      loading,
      unlocked,
      vaultConfigured,
      hasPin,
      hasPattern,
      hasSecurityQuestion,
      lockoutRemainingMs,
      biometricLabel,
      vaultBiometricAvailable,
      refreshSettings,
      setupVault,
      setupPin,
      unlockWithPin,
      unlockWithPattern,
      unlockWithBiometric,
      changeCredential,
      setSecurityQuestion,
      bootstrapSecurityQuestion,
      verifySecurityAnswer,
      resetCredentialWithSecurityAnswer,
      enableVaultBiometric,
      disableVaultBiometric,
      lock,
      touchActivity,
    }),
    [
      settings,
      loading,
      unlocked,
      vaultConfigured,
      hasPin,
      hasPattern,
      hasSecurityQuestion,
      lockoutRemainingMs,
      biometricLabel,
      vaultBiometricAvailable,
      refreshSettings,
      setupVault,
      setupPin,
      unlockWithPin,
      unlockWithPattern,
      unlockWithBiometric,
      changeCredential,
      setSecurityQuestion,
      bootstrapSecurityQuestion,
      verifySecurityAnswer,
      resetCredentialWithSecurityAnswer,
      enableVaultBiometric,
      disableVaultBiometric,
      lock,
      touchActivity,
    ]
  );

  return <PrivateVaultContext.Provider value={value}>{children}</PrivateVaultContext.Provider>;
}

export function usePrivateVault() {
  const ctx = useContext(PrivateVaultContext);
  if (!ctx) throw new Error('usePrivateVault must be used within PrivateVaultProvider');
  return ctx;
}

export async function checkVaultConfigured(userId: string) {
  return isVaultConfigured(userId);
}
