import { supabase } from '@/lib/supabase';
import { fetchDirectoryProfile, fetchDirectoryProfiles } from '@/services/directory';
import type { Profile } from '@/types/database';

export async function searchStudents(query: string, currentUserId: string) {
  const { data, error } = await supabase.rpc('search_directory_profiles', {
    p_query: query,
    p_exclude_user_id: currentUserId,
    p_limit: 30,
  });
  if (error) throw error;

  const { data: blocked } = await supabase
    .from('blocked_users')
    .select('blocked_id')
    .eq('blocker_id', currentUserId);
  const blockedSet = new Set((blocked ?? []).map((b) => b.blocked_id));

  return ((data ?? []) as Profile[]).filter((p) => !blockedSet.has(p.id));
}

export async function muteUser(muterId: string, mutedId: string) {
  const { error } = await supabase.from('muted_users').insert({ muter_id: muterId, muted_id: mutedId });
  if (error) throw error;
}

export async function unmuteUser(muterId: string, mutedId: string) {
  const { error } = await supabase
    .from('muted_users')
    .delete()
    .eq('muter_id', muterId)
    .eq('muted_id', mutedId);
  if (error) throw error;
}

export async function fetchMutedUsers(userId: string) {
  const { data, error } = await supabase
    .from('muted_users')
    .select('muted_id, created_at')
    .eq('muter_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  const profiles = await fetchDirectoryProfiles((data ?? []).map((r) => r.muted_id));
  const map = new Map(profiles.map((p) => [p.id, p]));
  return (data ?? []).map((r) => ({
    ...r,
    profiles: map.get(r.muted_id) ?? null,
  }));
}

export async function fetchBlockedUsers(userId: string) {
  const { data, error } = await supabase
    .from('blocked_users')
    .select('blocked_id, created_at')
    .eq('blocker_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  const profiles = await fetchDirectoryProfiles((data ?? []).map((r) => r.blocked_id));
  const map = new Map(profiles.map((p) => [p.id, p]));
  return (data ?? []).map((r) => ({
    ...r,
    profiles: map.get(r.blocked_id) ?? null,
  }));
}

export async function unblockUser(blockerId: string, blockedId: string) {
  const { error } = await supabase
    .from('blocked_users')
    .delete()
    .eq('blocker_id', blockerId)
    .eq('blocked_id', blockedId);
  if (error) throw error;
}

export async function blockUser(blockerId: string, blockedId: string) {
  await supabase.from('blocked_users').insert({ blocker_id: blockerId, blocked_id: blockedId });
}

export async function fetchProfileById(userId: string) {
  const profile = await fetchDirectoryProfile(userId);
  if (!profile) throw new Error('Profile not found');
  return profile;
}

export async function fetchProfileFieldVisibility(userId: string) {
  const { data, error } = await supabase.rpc('get_profile_field_visibility', {
    target_user_id: userId,
  });
  if (error) throw error;
  return (data ?? {}) as {
    show_bio?: boolean;
    show_school?: boolean;
    show_department?: boolean;
    show_level?: boolean;
    show_location?: boolean;
    show_website?: boolean;
    show_joined?: boolean;
  };
}

export async function fetchPrivacySettings(userId: string) {
  const { data, error } = await supabase
    .from('privacy_settings')
    .select('profile_visibility, posts_visibility, show_bio, show_school, show_followers')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}
