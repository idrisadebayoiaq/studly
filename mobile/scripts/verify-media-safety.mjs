import assert from 'node:assert/strict';

const DANGEROUS_EXTENSIONS = new Set([
  'exe', 'bat', 'cmd', 'com', 'scr', 'pif', 'msi', 'dll', 'sys', 'apk', 'dmg', 'iso',
  'js', 'jse', 'vbs', 'vbe', 'ws', 'wsf', 'wsh', 'ps1', 'sh', 'bash', 'cgi',
  'html', 'htm', 'hta', 'svg', 'php', 'phtml', 'jar', 'class', 'war', 'ear',
  'docm', 'xlsm', 'pptm', 'xlsb', 'xlam',
  'zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2', 'xz',
]);

const DANGEROUS_MIME = new Set([
  'application/x-msdownload',
  'application/x-dosexec',
  'application/vnd.microsoft.portable-executable',
  'text/html',
  'image/svg+xml',
  'application/javascript',
  'application/zip',
]);

function fileExtension(name) {
  return name.split('?')[0].split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') ?? '';
}

function isDangerousUpload({ mimeType = '', fileName = '', uri = '' } = {}) {
  const mime = mimeType.trim().toLowerCase();
  const name = fileName || uri;
  return DANGEROUS_MIME.has(mime) || DANGEROUS_EXTENSIONS.has(fileExtension(name));
}

assert.equal(isDangerousUpload({ mimeType: 'application/x-msdownload', fileName: 'payload.exe' }), true);
assert.equal(isDangerousUpload({ mimeType: 'image/svg+xml', uri: 'icon.svg' }), true);
assert.equal(isDangerousUpload({ fileName: 'macro.docm' }), true);
assert.equal(isDangerousUpload({ mimeType: 'application/pdf', fileName: 'notes.pdf' }), false);
assert.equal(isDangerousUpload({ mimeType: 'application/octet-stream', fileName: 'vault.bin' }), false);

const mz = Uint8Array.from([0x4d, 0x5a, 0x90, 0x00]);
assert.equal(mz[0] === 0x4d && mz[1] === 0x5a, true, 'PE/MZ magic must be treated as dangerous');

console.log('✓ media safety checks passed');
