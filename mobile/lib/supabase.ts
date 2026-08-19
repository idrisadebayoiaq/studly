import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import { AppState, Platform } from 'react-native';

import { deleteSecureItem, getSecureItem, setSecureItem } from '@/lib/secure-storage';

import type { Database } from '@/types/database';

const extra = (Constants.expoConfig?.extra ?? {}) as {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
};

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || extra.supabaseUrl || '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || extra.supabaseAnonKey || '';

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Studly is missing Supabase URL or anon key. Check EXPO_PUBLIC_* env at build time.');
}

const ExpoSecureStoreAdapter = {
  getItem: (key: string) => getSecureItem(key),
  setItem: (key: string, value: string) => setSecureItem(key, value),
  removeItem: (key: string) => deleteSecureItem(key),
};

export const supabase = createClient<Database>(
  supabaseUrl || 'https://unavailable.supabase.co',
  supabaseAnonKey || 'unavailable',
  {
    auth: {
      storage: Platform.OS === 'web' ? undefined : ExpoSecureStoreAdapter,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: Platform.OS === 'web',
      flowType: 'pkce',
    },
  }
);

AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
