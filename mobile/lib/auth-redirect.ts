import { Platform } from 'react-native';

/** Email confirmation / reset links must land on the web origin, not the native scheme. */
export function getAuthRedirectUrl(path: string) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.origin}${normalized}`;
  }
  return `studly:/${normalized}`;
}
