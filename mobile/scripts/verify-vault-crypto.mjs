import assert from 'node:assert/strict';

const VAULT_FILE_MAGIC = 'ST14';
const VAULT_CHUNK_SIZE = 256 * 1024;

function utf8ToBytes(str) {
  return new TextEncoder().encode(str);
}

function encodeU32(value) {
  return Uint8Array.from([
    (value >>> 24) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 8) & 0xff,
    value & 0xff,
  ]);
}

function decodeU32(bytes, offset = 0) {
  return (
    ((bytes[offset] ?? 0) << 24) |
    ((bytes[offset + 1] ?? 0) << 16) |
    ((bytes[offset + 2] ?? 0) << 8) |
    (bytes[offset + 3] ?? 0)
  ) >>> 0;
}

function buildVaultFileHeader(chunkSize = VAULT_CHUNK_SIZE) {
  const header = new Uint8Array(9);
  header.set(utf8ToBytes(VAULT_FILE_MAGIC), 0);
  header[4] = 1;
  header.set(encodeU32(chunkSize), 5);
  return header;
}

function parseVaultFileHeader(payload) {
  if (payload.length < 9) return null;
  const magic = new TextDecoder().decode(payload.slice(0, 4));
  if (magic !== VAULT_FILE_MAGIC) return null;
  if (payload[4] !== 1) return null;
  return { chunkSize: decodeU32(payload, 5), offset: 9 };
}

function parseKdfParams(value) {
  if (!value || typeof value !== 'object') return { version: 1, N: 4096 };
  return { version: value.version === 2 ? 2 : 1, N: value.N ?? (value.version === 2 ? 16384 : 4096) };
}

function isPrivateNotificationPayload(data, type) {
  if (type && (type.startsWith('private') || type.startsWith('private_'))) return true;
  if (!data) return false;
  if (data.private === true || data.sensitive === true) return true;
  const payloadType = String(data.type ?? type ?? '');
  return payloadType.startsWith('private');
}

function sanitizePrivateNotification(input) {
  const type = String(input.type ?? input.data?.type ?? 'general');
  const data = { ...(input.data ?? {}), type };
  if (!isPrivateNotificationPayload(data, type)) {
    return { type, title: input.title ?? '', body: input.body ?? '', data };
  }
  return {
    type: type.startsWith('private') ? type : 'private',
    title: 'Private area',
    body: 'Open the app to continue',
    data: { type: type.startsWith('private') ? type : 'private', private: true, sensitive: true },
  };
}

assert.equal(parseKdfParams({ version: 2, N: 16384 }).N, 16384);
assert.equal(parseKdfParams(null).version, 1);

const header = buildVaultFileHeader(VAULT_CHUNK_SIZE);
assert.equal(header.length, 9);
const parsed = parseVaultFileHeader(header);
assert.ok(parsed);
assert.equal(parsed.chunkSize, VAULT_CHUNK_SIZE);
assert.equal(parsed.offset, 9);
assert.equal(decodeU32(encodeU32(123456)), 123456);

assert.equal(isPrivateNotificationPayload({ type: 'private_item' }), true);
assert.equal(isPrivateNotificationPayload({ type: 'task' }), false);

const sanitized = sanitizePrivateNotification({
  type: 'private_item',
  title: 'Secret note title',
  body: 'Very sensitive body',
  data: { item_id: 'abc' },
});
assert.equal(sanitized.title, 'Private area');
assert.equal(sanitized.body, 'Open the app to continue');
assert.equal(sanitized.data.private, true);
assert.equal(sanitized.data.item_id, undefined);

console.log('Vault crypto verification passed.');
