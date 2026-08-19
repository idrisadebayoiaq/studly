import { supabase } from '@/lib/supabase';
import type { Profile, School } from '@/types/database';

type DirectoryRow = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  school_id: string | null;
  department: string | null;
  course_level: string | null;
  account_status: string;
  schools: School | null;
};

function toProfile(row: DirectoryRow): Profile {
  return {
    id: row.id,
    username: row.username,
    display_name: row.display_name,
    avatar_url: row.avatar_url,
    bio: row.bio,
    school_id: row.school_id,
    department: row.department,
    course_level: row.course_level,
    account_status: row.account_status,
    schools: row.schools,
    // Private/base columns are intentionally omitted from the public directory.
    banner_url: null,
    banner_media_id: null,
    avatar_media_id: null,
    phone: null,
    phone_hash: null,
    email_hash: null,
    location: null,
    website: null,
    ban_reason: null,
    banned_until: null,
    welcome_sent_at: null,
    created_at: null,
    updated_at: null,
  };
}

/** Safe public profile projection for other users. */
export async function fetchDirectoryProfiles(ids: string[]): Promise<Profile[]> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return [];

  const { data, error } = await supabase.rpc('get_directory_profiles', {
    p_ids: unique,
  });
  if (error) throw error;
  return ((data ?? []) as DirectoryRow[]).map(toProfile);
}

export async function fetchDirectoryProfile(userId: string): Promise<Profile | null> {
  const rows = await fetchDirectoryProfiles([userId]);
  return rows[0] ?? null;
}

export async function searchDirectoryProfiles(
  query: string,
  excludeUserId?: string
): Promise<Profile[]> {
  const value = query.trim();
  if (value.length < 2) return [];
  const { data, error } = await supabase.rpc('search_directory_profiles', {
    p_query: value,
    p_exclude_user_id: excludeUserId,
    p_limit: 20,
  });
  if (error) throw error;
  return ((data ?? []) as unknown as DirectoryRow[]).map(toProfile);
}
