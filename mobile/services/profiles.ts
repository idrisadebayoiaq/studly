import { supabase } from '@/lib/supabase';
import type { Profile, ProfileUpdate, School } from '@/types/database';

export async function fetchProfile(userId: string) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*, schools(*)')
    .eq('id', userId)
    .single();

  if (error) throw error;
  return data as Profile;
}

export async function updateProfile(userId: string, updates: ProfileUpdate) {
  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select('*, schools(*)')
    .single();

  if (error) throw error;
  return data as Profile;
}

export async function fetchSchools() {
  const { data, error } = await supabase
    .from('schools')
    .select('id, name, city, country, created_at')
    .order('name');

  if (error) throw error;
  return data as School[];
}

/** Find an existing school by name (case-insensitive) or create it so friend matching still works via school_id. */
export async function findOrCreateSchool(name: string, city?: string | null, country = 'Nigeria') {
  const cleaned = name.trim();
  if (cleaned.length < 2) throw new Error('School name is too short');

  const { data: existing } = await supabase
    .from('schools')
    .select('id, name, city, country, created_at')
    .ilike('name', cleaned)
    .maybeSingle();
  if (existing) return existing as School;

  const { data: rpcId, error: rpcError } = await supabase.rpc('find_or_create_school', {
    p_name: cleaned,
    p_city: city ?? undefined,
    p_country: country,
  });
  if (rpcError) {
    // Fallback direct insert if RPC unavailable
    const { data: inserted, error: insertError } = await supabase
      .from('schools')
      .insert({ name: cleaned, city: city ?? null, country })
      .select('id, name, city, country, created_at')
      .single();
    if (insertError) throw insertError;
    return inserted as School;
  }

  const { data: school, error } = await supabase
    .from('schools')
    .select('id, name, city, country, created_at')
    .eq('id', rpcId)
    .single();
  if (error) throw error;
  return school as School;
}

export async function isUsernameAvailable(username: string, currentUserId: string) {
  const { data, error } = await supabase.rpc('is_username_taken', {
    p_username: username.toLowerCase(),
    p_exclude_user_id: currentUserId,
  });

  if (error) throw error;
  return !data;
}
