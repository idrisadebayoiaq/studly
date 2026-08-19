import { keyFromBase64, keyToBase64 } from '@/lib/biometric';
import { suppressAppLock } from '@/lib/app-lock-gate';
import { deleteSecureItem, getSecureItem, setSecureItem } from '@/lib/secure-storage';

const VAULT_BIOMETRIC_KEY = (userId: string) => `studly_vault_bio_${userId}`;
/** Marker without requireAuthentication — existence checks must not open a biometric prompt. */
const VAULT_BIOMETRIC_FLAG = (userId: string) => `studly_vault_bio_flag_${userId}`;

export async function saveVaultKeyForBiometric(userId: string, key: Uint8Array) {
  suppressAppLock(120_000);
  try {
    await setSecureItem(VAULT_BIOMETRIC_KEY(userId), keyToBase64(key), {
      requireAuthentication: true,
      authenticationPrompt: 'Unlock your private area',
    });
    await setSecureItem(VAULT_BIOMETRIC_FLAG(userId), '1');
  } finally {
    suppressAppLock(5_000);
  }
}

export async function loadVaultKeyWithBiometric(userId: string): Promise<Uint8Array | null> {
  suppressAppLock(120_000);
  try {
    const stored = await getSecureItem(VAULT_BIOMETRIC_KEY(userId), {
      requireAuthentication: true,
      authenticationPrompt: 'Unlock your private area',
    });
    if (!stored) return null;
    return keyFromBase64(stored);
  } catch {
    return null;
  } finally {
    suppressAppLock(5_000);
  }
}

export async function clearVaultBiometricKey(userId: string) {
  try {
    await deleteSecureItem(VAULT_BIOMETRIC_KEY(userId));
  } catch {
    // Key may not exist
  }
  try {
    await deleteSecureItem(VAULT_BIOMETRIC_FLAG(userId));
  } catch {
    // Flag may not exist
  }
}

export async function hasVaultBiometricKey(userId: string): Promise<boolean> {
  try {
    const flag = await getSecureItem(VAULT_BIOMETRIC_FLAG(userId));
    if (flag === '1') return true;
    // Legacy: key may exist without flag (do not read the auth-gated key — that prompts biometrics)
    return false;
  } catch {
    return false;
  }
}
