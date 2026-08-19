/** Suppress Studly app/vault lock while system pickers (gallery, camera, files) are open. */

let suppressUntil = 0;

export function suppressAppLock(durationMs = 180_000) {
  const until = Date.now() + durationMs;
  if (until > suppressUntil) suppressUntil = until;
}

export function isAppLockSuppressed() {
  return Date.now() < suppressUntil;
}

export async function withAppLockSuppressed<T>(fn: () => Promise<T>, durationMs = 180_000): Promise<T> {
  suppressAppLock(durationMs);
  try {
    return await fn();
  } finally {
    // Keep a short grace window so the active transition after the picker doesn't re-lock.
    suppressAppLock(8_000);
  }
}
