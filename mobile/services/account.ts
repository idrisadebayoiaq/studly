import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase';
import { clearBiometricSession } from '@/lib/biometric-auth';
import { cacheRemove } from '@/lib/offline-cache';

export type UserDataExport = {
  exported_at: string;
  profile: unknown;
  courses: unknown[];
  tasks: unknown[];
  notes: unknown[];
  exams: unknown[];
  goals: unknown[];
  timetables: unknown[];
  posts: unknown[];
};

export async function exportMyData(userId: string): Promise<UserDataExport> {
  const [
    profile,
    courses,
    tasks,
    notes,
    exams,
    goals,
    timetables,
    posts,
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select(
        'id, username, display_name, avatar_url, banner_url, bio, location, website, department, course_level, school_id, account_status, ban_reason, banned_until, avatar_media_id, banner_media_id, phone, phone_hash, email_hash, welcome_sent_at, created_at, updated_at'
      )
      .eq('id', userId)
      .maybeSingle(),
    supabase
      .from('courses')
      .select('id, user_id, name, code, lecturer, semester, description, color, school_id, created_at, updated_at')
      .eq('user_id', userId),
    supabase
      .from('tasks')
      .select(
        'id, user_id, title, description, due_date, reminder_at, priority, status, course_id, course_offering_id, linked_assignment_id, created_at, updated_at'
      )
      .eq('user_id', userId),
    supabase
      .from('notes')
      .select(
        'id, user_id, title, content, course_id, course_offering_id, is_pinned, is_favourite, created_at, updated_at'
      )
      .eq('user_id', userId),
    supabase
      .from('exams')
      .select(
        'id, user_id, title, exam_date, location, topics, notes, reminder_at, course_id, course_offering_id, linked_exam_id, source_type, verification_status, created_at, updated_at'
      )
      .eq('user_id', userId),
    supabase
      .from('goals')
      .select(
        'id, user_id, title, target_value, current_value, unit, deadline, course_offering_id, created_at, updated_at'
      )
      .eq('user_id', userId),
    supabase
      .from('timetables')
      .select(
        'id, user_id, timezone, semester_start, semester_end, is_active, source_method, source_job_id, created_at, updated_at, timetable_entries(id, timetable_id, user_id, day_of_week, start_time, end_time, subject, room, lecturer, course_code, course_id, recurrence_rule, recurrence_end, reminder_minutes, source_confidence, source_job_id, created_at, updated_at)'
      )
      .eq('user_id', userId),
    supabase.from('posts').select('id, content, created_at, visibility').eq('user_id', userId),
  ]);

  const errors = [profile, courses, tasks, notes, exams, goals, timetables, posts]
    .map((r) => r.error)
    .filter(Boolean);
  if (errors.length) throw errors[0];

  return {
    exported_at: new Date().toISOString(),
    profile: profile.data,
    courses: courses.data ?? [],
    tasks: tasks.data ?? [],
    notes: notes.data ?? [],
    exams: exams.data ?? [],
    goals: goals.data ?? [],
    timetables: timetables.data ?? [],
    posts: posts.data ?? [],
  };
}

export async function shareExportedData(userId: string) {
  const payload = await exportMyData(userId);
  const json = JSON.stringify(payload, null, 2);
  const fileName = `studly-data-export-${new Date().toISOString().slice(0, 10)}.json`;

  if (Platform.OS === 'web') {
    // Web: download via blob
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  const path = `${FileSystem.cacheDirectory}${fileName}`;
  await FileSystem.writeAsStringAsync(path, json, { encoding: 'utf8' });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(path, {
      mimeType: 'application/json',
      dialogTitle: 'Export your Studly data',
      UTI: 'public.json',
    });
  } else {
    throw new Error('Sharing is not available on this device');
  }
}

export async function deleteMyAccount(userId: string) {
  const { error } = await supabase.rpc('delete_own_account');
  if (error) throw error;

  await clearBiometricSession();
  await Promise.all([
    cacheRemove(`tasks:${userId}`),
    cacheRemove(`exams:${userId}`),
    cacheRemove(`notes:${userId}`),
    cacheRemove(`timetable:${userId}`),
  ]);

  await supabase.auth.signOut();
}
