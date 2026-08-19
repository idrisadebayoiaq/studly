import * as Crypto from 'expo-crypto';
import { gcm } from '@noble/ciphers/aes.js';
import { scrypt } from '@noble/hashes/scrypt.js';
import {
  CURRENT_KDF,
  KDF_V1,
  VAULT_CHUNK_SIZE,
  VAULT_MAX_FILE_BYTES,
  buildVaultFileHeader,
  bytesToUtf8,
  decodeU32,
  encodeU32,
  fromBase64,
  parseKdfParams,
  parseVaultFileHeader,
  toBase64,
  utf8ToBytes,
  type KdfParams,
} from '@/lib/vault-crypto';

export {
  CURRENT_KDF,
  KDF_V1,
  KDF_V2,
  VAULT_CHUNK_SIZE,
  VAULT_MAX_FILE_BYTES,
  parseKdfParams,
  type KdfParams,
} from '@/lib/vault-crypto';

const SALT_BYTES = 16;

function randomBytes(n: number): Uint8Array {
  return Crypto.getRandomBytes(n);
}

function scryptParams(params: KdfParams) {
  return { N: params.N, r: params.r, p: params.p, dkLen: params.dkLen };
}

export async function hashSecret(
  secret: string,
  salt?: Uint8Array,
  params: KdfParams = CURRENT_KDF
): Promise<{ hash: string; salt: string }> {
  await new Promise((r) => setTimeout(r, 16));
  const saltBytes = salt ?? randomBytes(SALT_BYTES);
  const key = scrypt(utf8ToBytes(secret.normalize('NFKC')), saltBytes, scryptParams(params));
  return { hash: toBase64(key), salt: toBase64(saltBytes) };
}

export async function verifySecret(
  secret: string,
  stored: string,
  params: KdfParams = KDF_V1
): Promise<boolean> {
  const [saltB64, hashB64] = stored.split(':');
  if (!saltB64 || !hashB64) return false;
  const { hash } = await hashSecret(secret, fromBase64(saltB64), params);
  return hash === hashB64;
}

export function formatStoredHash(salt: string, hash: string): string {
  return `${salt}:${hash}`;
}

export async function createStoredHash(secret: string, params: KdfParams = CURRENT_KDF): Promise<string> {
  const { hash, salt } = await hashSecret(secret, undefined, params);
  return formatStoredHash(salt, hash);
}

export function splitStoredHash(stored: string | null | undefined): { salt: string; hash: string } | null {
  if (!stored) return null;
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return null;
  return { salt, hash };
}

export function deriveKeyFromSecret(
  secret: string,
  saltB64: string,
  params: KdfParams = CURRENT_KDF
): Uint8Array {
  return scrypt(utf8ToBytes(secret.normalize('NFKC')), fromBase64(saltB64), scryptParams(params));
}

export async function deriveKeyFromSecretAsync(
  secret: string,
  saltB64: string,
  params: KdfParams = CURRENT_KDF
): Promise<Uint8Array> {
  await new Promise((r) => setTimeout(r, 16));
  return deriveKeyFromSecret(secret, saltB64, params);
}

export async function deriveVerifierHash(
  secret: string,
  saltB64: string,
  params: KdfParams
): Promise<string> {
  const { hash } = await hashSecret(secret, fromBase64(saltB64), params);
  return hash;
}

export function encryptText(plaintext: string, key: Uint8Array): string {
  const iv = randomBytes(12);
  const cipher = gcm(key, iv);
  const encrypted = cipher.encrypt(utf8ToBytes(plaintext));
  return `${toBase64(iv)}:${toBase64(encrypted)}`;
}

export function decryptText(payload: string, key: Uint8Array): string {
  const [ivB64, dataB64] = payload.split(':');
  if (!ivB64 || !dataB64) throw new Error('Invalid encrypted payload');
  const iv = fromBase64(ivB64);
  const data = fromBase64(dataB64);
  const cipher = gcm(key, iv);
  return bytesToUtf8(cipher.decrypt(data));
}

function encryptChunk(data: Uint8Array, key: Uint8Array): Uint8Array {
  const iv = randomBytes(12);
  const cipher = gcm(key, iv);
  const encrypted = cipher.encrypt(data);
  const out = new Uint8Array(16 + encrypted.length);
  out.set(iv, 0);
  out.set(encodeU32(encrypted.length), 12);
  out.set(encrypted, 16);
  return out;
}

function decryptChunk(payload: Uint8Array, key: Uint8Array, offset: number): { plain: Uint8Array; next: number } {
  if (offset + 16 > payload.length) throw new Error('Invalid encrypted file');
  const iv = payload.slice(offset, offset + 12);
  const len = decodeU32(payload, offset + 12);
  const start = offset + 16;
  const end = start + len;
  if (end > payload.length) throw new Error('Invalid encrypted file');
  const cipher = gcm(key, iv);
  return { plain: cipher.decrypt(payload.slice(start, end)), next: end };
}

export async function encryptBytes(data: Uint8Array, key: Uint8Array): Promise<Uint8Array> {
  if (data.byteLength > VAULT_MAX_FILE_BYTES) {
    throw new Error('File is too large for private storage');
  }
  const header = buildVaultFileHeader(VAULT_CHUNK_SIZE);
  const chunks: Uint8Array[] = [];
  for (let offset = 0; offset < data.length; offset += VAULT_CHUNK_SIZE) {
    chunks.push(encryptChunk(data.subarray(offset, Math.min(offset + VAULT_CHUNK_SIZE, data.length)), key));
  }
  const total = header.length + chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Uint8Array(total);
  out.set(header, 0);
  let cursor = header.length;
  for (const chunk of chunks) {
    out.set(chunk, cursor);
    cursor += chunk.length;
  }
  return out;
}

export function decryptBytes(payload: Uint8Array, key: Uint8Array): Uint8Array {
  const header = parseVaultFileHeader(payload);
  if (!header) {
    const iv = payload.slice(0, 12);
    const data = payload.slice(12);
    const cipher = gcm(key, iv);
    return cipher.decrypt(data);
  }

  const plains: Uint8Array[] = [];
  let offset = header.offset;
  while (offset < payload.length) {
    const result = decryptChunk(payload, key, offset);
    plains.push(result.plain);
    offset = result.next;
  }
  const total = plains.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Uint8Array(total);
  let cursor = 0;
  for (const chunk of plains) {
    out.set(chunk, cursor);
    cursor += chunk.length;
  }
  return out;
}

export function generateVaultSalt(): string {
  return toBase64(randomBytes(SALT_BYTES));
}

export function parseKdf(value: unknown): KdfParams {
  return parseKdfParams(value);
}
