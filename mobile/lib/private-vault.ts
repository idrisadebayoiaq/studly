import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import { keyFromBase64, keyToBase64 } from '@/lib/biometric';
import { deleteSecureItem, getSecureItem, setSecureItem } from '@/lib/secure-storage';
import { queryClient } from '@/lib/query-client';
import {
  VAULT_QUERY_PREFIXES,
  getLockoutDelayMs,
  getLockoutRemainingMs,
  isLockedOut,
} from '@/lib/vault-crypto';

const VAULT_SALT_KEY = 'studly_vault_salt';
const VAULT_KEY_PREFIX = 'studly_vault_master_';

let sessionKey: Uint8Array | null = null;
let unlockedAt: number | null = null;
const collectionSessionKeys = new Map<string, Uint8Array>();

export { getLockoutDelayMs, getLockoutRemainingMs, isLockedOut };

export function getPrivateCacheDirectory(): string | null {
  if (!FileSystem.cacheDirectory) return null;
  return `${FileSystem.cacheDirectory}private-vault/`;
}

export function privateCachePath(fileName: string): string {
  const dir = getPrivateCacheDirectory();
  if (!dir) throw new Error('Private cache is unavailable');
  return `${dir}${fileName}`;
}

export function setSessionKey(key: Uint8Array) {
  sessionKey = key;
  unlockedAt = Date.now();
}

export function getSessionKey(): Uint8Array | null {
  return sessionKey;
}

export function isVaultUnlocked(): boolean {
  return sessionKey !== null;
}

export function lockVault() {
  sessionKey = null;
  unlockedAt = null;
  collectionSessionKeys.clear();
}

export function clearDecryptedPrivateQueries() {
  queryClient.removeQueries({
    predicate: (query) => VAULT_QUERY_PREFIXES.some((prefix) => String(query.queryKey[0] ?? '').startsWith(prefix)),
  });
}

async function overwriteAndDelete(uri: string) {
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (info.exists && !info.isDirectory && 'size' in info && (info.size ?? 0) > 0) {
      const length = Math.min(info.size ?? 0, 65536);
      const noise = Crypto.getRandomBytes(length);
      let binary = '';
      for (let i = 0; i < noise.length; i++) binary += String.fromCharCode(noise[i]!);
      await FileSystem.writeAsStringAsync(uri, btoa(binary), {
        encoding: FileSystem.EncodingType.Base64,
      });
    }
  } catch {
    // Best-effort overwrite; flash storage may not guarantee it.
  }
  try {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  } catch {
    // File may already be gone.
  }
}

/** Remove decrypted private files from the device cache directory. */
export async function purgePrivateFileCache() {
  const cacheDirectory = FileSystem.cacheDirectory;
  if (!cacheDirectory) return;

  const vaultDir = getPrivateCacheDirectory();
  if (vaultDir) {
    try {
      const info = await FileSystem.getInfoAsync(vaultDir);
      if (info.exists) {
        const entries = await FileSystem.readDirectoryAsync(vaultDir);
        await Promise.allSettled(entries.map((name) => overwriteAndDelete(`${vaultDir}${name}`)));
        await FileSystem.deleteAsync(vaultDir, { idempotent: true });
      }
    } catch {
      // Cache may be unavailable during teardown.
    }
  }

  try {
    const entries = await FileSystem.readDirectoryAsync(cacheDirectory);
    await Promise.allSettled(
      entries
        .filter((name) => name.startsWith('private-'))
        .map((name) => overwriteAndDelete(`${cacheDirectory}${name}`))
    );
  } catch {
    // Cache may be unavailable during teardown.
  }
}

/** Lock vault keys, drop decrypted query cache, and purge plaintext files. */
export async function purgeVaultSession() {
  lockVault();
  clearDecryptedPrivateQueries();
  await purgePrivateFileCache();
}

export function setCollectionSessionKey(collectionId: string, key: Uint8Array) {
  collectionSessionKeys.set(collectionId, key);
  touchVaultActivity();
}

export function getCollectionSessionKey(collectionId: string): Uint8Array | null {
  return collectionSessionKeys.get(collectionId) ?? null;
}

export function lockCollection(collectionId: string) {
  collectionSessionKeys.delete(collectionId);
}

export function lockAllCollections() {
  collectionSessionKeys.clear();
}

export function getUnlockedAt(): number | null {
  return unlockedAt;
}

export function touchVaultActivity() {
  if (sessionKey) unlockedAt = Date.now();
}

export async function getVaultSalt(userId: string): Promise<string | null> {
  return getSecureItem(`${VAULT_SALT_KEY}_${userId}`);
}

export async function setVaultSalt(userId: string, salt: string) {
  await setSecureItem(`${VAULT_SALT_KEY}_${userId}`, salt);
}

/** Persistent vault master key (independent of PIN/pattern so credentials can change). */
export async function saveVaultMasterKey(userId: string, key: Uint8Array) {
  await setSecureItem(`${VAULT_KEY_PREFIX}${userId}`, keyToBase64(key));
}

export async function loadVaultMasterKey(userId: string): Promise<Uint8Array | null> {
  const stored = await getSecureItem(`${VAULT_KEY_PREFIX}${userId}`);
  if (!stored) return null;
  return keyFromBase64(stored);
}

export function generateVaultMasterKey(): Uint8Array {
  return Crypto.getRandomBytes(32);
}

export async function clearVaultLocalData(userId: string) {
  await deleteSecureItem(`${VAULT_SALT_KEY}_${userId}`);
  await deleteSecureItem(`${VAULT_KEY_PREFIX}${userId}`);
  await deleteSecureItem(`studly_vault_key_${userId}`);
  const { clearVaultBiometricKey } = await import('@/lib/biometric-vault');
  await clearVaultBiometricKey(userId);
  await purgeVaultSession();
}

/** Normalize pattern cell path to a stable secret string. */
export function patternToSecret(cells: number[]): string {
  return cells.join('-');
}
