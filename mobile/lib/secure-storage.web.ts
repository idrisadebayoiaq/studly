type SecureOptions = {
  requireAuthentication?: boolean;
  authenticationPrompt?: string;
};

export async function getSecureItem(key: string, _options?: SecureOptions) {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export async function setSecureItem(key: string, value: string, _options?: SecureOptions) {
  globalThis.localStorage?.setItem(key, value);
}

export async function deleteSecureItem(key: string) {
  try {
    globalThis.localStorage?.removeItem(key);
  } catch {
    // Private browsing or disabled storage.
  }
}
