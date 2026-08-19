export type KdfParams = {
  alg: 'scrypt';
  version: 1 | 2;
  N: number;
  r: number;
  p: number;
  dkLen: number;
};

/** Legacy interactive cost used before Phase 14. */
export const KDF_V1: KdfParams = {
  alg: 'scrypt',
  version: 1,
  N: 2 ** 12,
  r: 8,
  p: 1,
  dkLen: 32,
};

/** Current cost: 4× N, still within a mobile unlock budget. */
export const KDF_V2: KdfParams = {
  alg: 'scrypt',
  version: 2,
  N: 2 ** 14,
  r: 8,
  p: 1,
  dkLen: 32,
};

export const CURRENT_KDF = KDF_V2;

export const VAULT_FILE_MAGIC = 'ST14';
export const VAULT_FILE_VERSION = 1;
export const VAULT_CHUNK_SIZE = 256 * 1024;
export const VAULT_MAX_FILE_BYTES = 50 * 1024 * 1024;
export const VAULT_QUERY_PREFIXES = ['private-items', 'private-collections', 'private-collection-items'] as const;

const PRIVATE_NOTIFICATION_TYPES = new Set([
  'private',
  'private_vault',
  'private_item',
  'private_collection',
  'private_reminder',
]);

export const PRIVATE_NOTIFICATION_TITLE = 'Private area';
export const PRIVATE_NOTIFICATION_BODY = 'Open the app to continue';

export function parseKdfParams(value: unknown): KdfParams {
  if (!value || typeof value !== 'object') return KDF_V1;
  const raw = value as Record<string, unknown>;
  const version = raw.version === 2 ? 2 : 1;
  const N = typeof raw.N === 'number' && raw.N > 0 ? raw.N : version === 2 ? KDF_V2.N : KDF_V1.N;
  return {
    alg: 'scrypt',
    version,
    N,
    r: typeof raw.r === 'number' && raw.r > 0 ? raw.r : 8,
    p: typeof raw.p === 'number' && raw.p > 0 ? raw.p : 1,
    dkLen: typeof raw.dkLen === 'number' && raw.dkLen > 0 ? raw.dkLen : 32,
  };
}

export function getLockoutDelayMs(failedAttempts: number): number {
  if (failedAttempts <= 3) return 0;
  if (failedAttempts <= 5) return 5000;
  if (failedAttempts <= 8) return 15000;
  return 60000;
}

/** Server lockout after a failed attempt number `nextAttempts`. */
export function lockoutSecondsForAttempt(nextAttempts: number): number {
  if (nextAttempts < 5) return 0;
  return Math.min(60 * 2 ** (nextAttempts - 5), 900);
}

export function isLockedOut(lockoutUntil: string | null | undefined, now = Date.now()): boolean {
  if (!lockoutUntil) return false;
  return new Date(lockoutUntil).getTime() > now;
}

export function getLockoutRemainingMs(lockoutUntil: string | null | undefined, now = Date.now()): number {
  if (!lockoutUntil) return 0;
  return Math.max(0, new Date(lockoutUntil).getTime() - now);
}

export function isPrivateNotificationPayload(data: Record<string, unknown> | undefined, type?: string): boolean {
  if (type && (PRIVATE_NOTIFICATION_TYPES.has(type) || type.startsWith('private_'))) return true;
  if (!data) return false;
  if (data.private === true || data.sensitive === true) return true;
  const payloadType = String(data.type ?? type ?? '');
  return PRIVATE_NOTIFICATION_TYPES.has(payloadType) || payloadType.startsWith('private_');
}

export function sanitizePrivateNotification(input: {
  type?: string;
  title?: string;
  body?: string;
  data?: Record<string, unknown>;
}): { type: string; title: string; body: string; data: Record<string, unknown> } {
  const type = String(input.type ?? input.data?.type ?? 'general');
  const data = { ...(input.data ?? {}), type };
  if (!isPrivateNotificationPayload(data, type)) {
    return {
      type,
      title: input.title ?? '',
      body: input.body ?? '',
      data,
    };
  }
  return {
    type: type.startsWith('private') ? type : 'private',
    title: PRIVATE_NOTIFICATION_TITLE,
    body: PRIVATE_NOTIFICATION_BODY,
    data: {
      type: type.startsWith('private') ? type : 'private',
      private: true,
      sensitive: true,
    },
  };
}

export function utf8ToBytes(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

export function bytesToUtf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary);
}

export function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function encodeU32(value: number): Uint8Array {
  return Uint8Array.from([
    (value >>> 24) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 8) & 0xff,
    value & 0xff,
  ]);
}

export function decodeU32(bytes: Uint8Array, offset = 0): number {
  return (
    ((bytes[offset] ?? 0) << 24) |
    ((bytes[offset + 1] ?? 0) << 16) |
    ((bytes[offset + 2] ?? 0) << 8) |
    (bytes[offset + 3] ?? 0)
  ) >>> 0;
}

export function buildVaultFileHeader(chunkSize = VAULT_CHUNK_SIZE): Uint8Array {
  const header = new Uint8Array(9);
  header.set(utf8ToBytes(VAULT_FILE_MAGIC), 0);
  header[4] = VAULT_FILE_VERSION;
  header.set(encodeU32(chunkSize), 5);
  return header;
}

export function parseVaultFileHeader(payload: Uint8Array): { chunkSize: number; offset: number } | null {
  if (payload.length < 9) return null;
  const magic = bytesToUtf8(payload.slice(0, 4));
  if (magic !== VAULT_FILE_MAGIC) return null;
  if (payload[4] !== VAULT_FILE_VERSION) return null;
  return { chunkSize: decodeU32(payload, 5), offset: 9 };
}

export function estimatedEncryptedSize(plainSize: number, chunkSize = VAULT_CHUNK_SIZE): number {
  const chunks = Math.max(1, Math.ceil(plainSize / chunkSize));
  // header + per chunk: iv(12) + len(4) + ciphertext + GCM tag(16)
  return 9 + chunks * (12 + 4 + chunkSize + 16);
}
