import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = '@studly_cache:';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const CacheTTL = {
  timetable: 7 * DAY,
  results: 7 * DAY,
  courseWork: DAY,
  profile: DAY,
  hierarchy: 7 * DAY,
  notifications: HOUR,
  default: DAY,
} as const;

export async function cacheSet<T>(key: string, data: T, ttlMs = CacheTTL.default) {
  await AsyncStorage.setItem(
    PREFIX + key,
    JSON.stringify({ data, expires: Date.now() + ttlMs })
  );
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data: T; expires: number };
    if (parsed.expires < Date.now()) {
      await AsyncStorage.removeItem(PREFIX + key);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

export async function cacheRemove(key: string) {
  await AsyncStorage.removeItem(PREFIX + key);
}

export async function clearOfflineCache() {
  const keys = await AsyncStorage.getAllKeys();
  const cacheKeys = keys.filter((key) => key.startsWith(PREFIX));
  if (cacheKeys.length) await AsyncStorage.multiRemove(cacheKeys);
}
