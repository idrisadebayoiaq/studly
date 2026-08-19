import type { MediaPurpose, MediaType, ValidationResult } from './types';

export const MEDIA_LIMITS = {
  image: 10 * 1024 * 1024,
  video: 100 * 1024 * 1024,
  document: 25 * 1024 * 1024,
  audio: 25 * 1024 * 1024,
  other: 25 * 1024 * 1024,
} as const;

const IMAGE_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/heic']);
const VIDEO_MIME = new Set(['video/mp4', 'video/quicktime', 'video/webm']);
const AUDIO_MIME = new Set(['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/wav', 'audio/aac', 'audio/ogg']);
const DOC_MIME = new Set([
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

export const DANGEROUS_EXTENSIONS = new Set([
  'exe', 'bat', 'cmd', 'com', 'scr', 'pif', 'msi', 'dll', 'sys', 'apk', 'dmg', 'iso',
  'js', 'jse', 'vbs', 'vbe', 'ws', 'wsf', 'wsh', 'ps1', 'sh', 'bash', 'cgi',
  'html', 'htm', 'hta', 'svg', 'php', 'phtml', 'jar', 'class', 'war', 'ear',
  'docm', 'xlsm', 'pptm', 'xlsb', 'xlam',
  'zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2', 'xz',
]);

export const DANGEROUS_MIME = new Set([
  'application/x-msdownload',
  'application/x-dosexec',
  'application/vnd.microsoft.portable-executable',
  'application/x-msdos-program',
  'application/x-executable',
  'application/x-sh',
  'application/x-bat',
  'application/x-csh',
  'application/javascript',
  'text/javascript',
  'text/html',
  'application/xhtml+xml',
  'image/svg+xml',
  'application/x-httpd-php',
  'application/java-archive',
  'application/x-iso9660-image',
  'application/zip',
  'application/x-rar-compressed',
  'application/x-7z-compressed',
  'application/gzip',
  'application/x-tar',
]);

export function fileExtension(name: string) {
  return name.split('?')[0].split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') ?? '';
}

export function isDangerousUpload(opts: { mimeType?: string; fileName?: string; uri?: string }) {
  const mime = (opts.mimeType ?? '').trim().toLowerCase();
  const name = opts.fileName || opts.uri || '';
  return DANGEROUS_MIME.has(mime) || DANGEROUS_EXTENSIONS.has(fileExtension(name));
}

export function guessMime(uri: string, fallback?: string): string {
  if (fallback) return fallback;
  const ext = uri.split('.').pop()?.split('?')[0]?.toLowerCase() ?? '';
  const map: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    heic: 'image/heic',
    mp4: 'video/mp4',
    mov: 'video/quicktime',
    webm: 'video/webm',
    mp3: 'audio/mpeg',
    m4a: 'audio/mp4',
    wav: 'audio/wav',
    aac: 'audio/aac',
    pdf: 'application/pdf',
    txt: 'text/plain',
  };
  return map[ext] ?? 'application/octet-stream';
}

export function inferMediaType(mime: string, hint?: MediaType): MediaType {
  if (hint) return hint;
  if (IMAGE_MIME.has(mime) || mime.startsWith('image/')) return 'image';
  if (VIDEO_MIME.has(mime) || mime.startsWith('video/')) return 'video';
  if (DOC_MIME.has(mime)) return 'document';
  if (mime.startsWith('audio/')) return 'audio';
  return 'other';
}

export function validateMedia(opts: {
  uri: string;
  purpose: MediaPurpose;
  mimeType?: string;
  fileSize?: number;
  mediaType?: MediaType;
}): ValidationResult {
  const mimeType = guessMime(opts.uri, opts.mimeType);
  const mediaType = inferMediaType(mimeType, opts.mediaType);
  const maxBytes = opts.purpose === 'private'
    ? 50 * 1024 * 1024
    : opts.purpose === 'profile'
      ? 5 * 1024 * 1024
      : MEDIA_LIMITS[mediaType];

  if (isDangerousUpload({ mimeType, uri: opts.uri })) {
    return {
      ok: false,
      error: 'This file type is not allowed',
      mediaType,
      mimeType,
      maxBytes,
    };
  }
  if (mediaType === 'image' && !IMAGE_MIME.has(mimeType) && !mimeType.startsWith('image/')) {
    return { ok: false, error: 'Unsupported image type', mediaType, mimeType, maxBytes };
  }
  if (mediaType === 'video' && !VIDEO_MIME.has(mimeType) && !mimeType.startsWith('video/')) {
    return { ok: false, error: 'Unsupported video type', mediaType, mimeType, maxBytes };
  }
  if (mediaType === 'audio' && !AUDIO_MIME.has(mimeType) && !mimeType.startsWith('audio/')) {
    return { ok: false, error: 'Unsupported audio type', mediaType, mimeType, maxBytes };
  }
  if (opts.fileSize != null && opts.fileSize > maxBytes) {
    return {
      ok: false,
      error: `File too large (max ${Math.round(maxBytes / (1024 * 1024))} MB)`,
      mediaType,
      mimeType,
      maxBytes,
    };
  }

  return { ok: true, mediaType, mimeType, maxBytes };
}
