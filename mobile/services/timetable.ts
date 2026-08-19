import { supabase } from '@/lib/supabase';
import { cacheGet, cacheSet } from '@/lib/offline-cache';
import type {
  Timetable,
  TimetableEntry,
  TimetableEntryDraft,
  TimetableOcrJob,
  TimetableSource,
} from '@/types/timetable';

export async function fetchActiveTimetable(userId: string) {
  try {
    const { data, error } = await supabase
      .from('timetables')
      .select(
        'id, user_id, semester_start, semester_end, is_active, source_method, timezone, source_job_id, created_at, updated_at'
      )
      .eq('user_id', userId)
      .eq('is_active', true)
      .maybeSingle();
    if (error) throw error;
    const timetable = data as Timetable | null;
    await cacheSet(`timetable:${userId}`, timetable);
    return timetable;
  } catch {
    return cacheGet<Timetable | null>(`timetable:${userId}`);
  }
}

export async function fetchTimetableEntries(timetableId: string) {
  try {
    const { data, error } = await supabase
      .from('timetable_entries')
      .select('*, courses(*)')
      .eq('timetable_id', timetableId)
      .order('day_of_week')
      .order('start_time');
    if (error) throw error;
    const entries = data as TimetableEntry[];
    await cacheSet(`timetable-entries:${timetableId}`, entries);
    return entries;
  } catch {
    const cached = await cacheGet<TimetableEntry[]>(`timetable-entries:${timetableId}`);
    if (cached) return cached;
    throw new Error('Unable to load timetable. Check your connection.');
  }
}

export async function confirmTimetable(
  userId: string,
  source: TimetableSource,
  semesterStart: string,
  semesterEnd: string,
  entries: TimetableEntryDraft[],
  options?: { timezone?: string; ocrJobId?: string }
) {
  const timezone =
    options?.timezone ||
    Intl.DateTimeFormat().resolvedOptions().timeZone ||
    'UTC';
  const normalizedEntries = entries.map((entry) => ({
    day_of_week: entry.day_of_week,
    start_time: entry.start_time,
    end_time: entry.end_time,
    subject: entry.subject.trim(),
    course_code: entry.course_code?.trim() || null,
    room: entry.room?.trim() || null,
    lecturer: entry.lecturer?.trim() || null,
    recurrence_rule: 'weekly',
    reminder_minutes: entry.reminder_minutes ?? 10,
    confidence: entry.confidence ?? null,
  }));

  const { data: timetableId, error } = await supabase.rpc('confirm_timetable', {
    p_source_method: source,
    p_semester_start: semesterStart,
    p_semester_end: semesterEnd,
    p_timezone: timezone,
    p_entries: normalizedEntries,
    p_ocr_job_id: options?.ocrJobId,
  });
  if (error) throw error;

  try {
    const { scheduleLectureRemindersForEntries } = await import('@/lib/notifications');
    await scheduleLectureRemindersForEntries(userId, entries, semesterEnd);
  } catch {
    // reminders are best-effort
  }

  const { data: timetable, error: fetchError } = await supabase
    .from('timetables')
    .select(
      'id, user_id, semester_start, semester_end, is_active, source_method, timezone, source_job_id, created_at, updated_at'
    )
    .eq('id', timetableId)
    .eq('user_id', userId)
    .single();
  if (fetchError) throw fetchError;
  return timetable as Timetable;
}

export async function createTimetableOcrJob(userId: string, mediaAssetId: string) {
  const { data, error } = await supabase
    .from('timetable_ocr_jobs')
    .insert({
      user_id: userId,
      media_asset_id: mediaAssetId,
      status: 'queued',
    })
    .select()
    .single();
  if (error) throw error;
  return data as TimetableOcrJob;
}

export async function processTimetableOcrJob(jobId: string) {
  const { data, error } = await supabase.functions.invoke('process-timetable-ocr', {
    body: { job_id: jobId },
  });
  if (error) throw new Error(error.message || 'OCR processing failed');
  if (data?.error) throw new Error(String(data.error));
  return fetchTimetableOcrJob(jobId);
}

export async function fetchTimetableOcrJob(jobId: string) {
  const { data, error } = await supabase
    .from('timetable_ocr_jobs')
    .select(
      'id, user_id, media_asset_id, status, provider, raw_text, extracted_entries, overall_confidence, error_code, error_message, reviewed_at, confirmed_at, created_at, updated_at'
    )
    .eq('id', jobId)
    .single();
  if (error) throw error;
  return data as unknown as TimetableOcrJob;
}

export async function reviewTimetableOcrJob(
  jobId: string,
  entries: TimetableEntryDraft[]
) {
  const { data, error } = await supabase.rpc('review_timetable_ocr_job', {
    p_job_id: jobId,
    p_entries: entries,
  });
  if (error) throw error;
  return data as unknown as TimetableOcrJob;
}

export async function deleteTimetableEntry(entryId: string) {
  const { error } = await supabase.from('timetable_entries').delete().eq('id', entryId);
  if (error) throw error;
}

export async function updateTimetableEntry(entryId: string, updates: Partial<TimetableEntryDraft>) {
  const { confidence, ...fields } = updates;
  const { data, error } = await supabase
    .from('timetable_entries')
    .update({
      ...fields,
      ...(confidence !== undefined ? { source_confidence: confidence } : {}),
    })
    .eq('id', entryId)
    .select('*, courses(*)')
    .single();
  if (error) throw error;
  return data as TimetableEntry;
}

export async function cancelOccurrence(entryId: string, exceptionDate: string) {
  const { error } = await supabase.from('timetable_exceptions').insert({
    entry_id: entryId,
    exception_date: exceptionDate,
    type: 'cancelled',
  });
  if (error) throw error;
}

export async function fetchExceptionsForEntries(entryIds: string[]) {
  if (!entryIds.length) return [];
  const { data, error } = await supabase
    .from('timetable_exceptions')
    .select('id, entry_id, exception_date, type, override_start, override_end, override_room, created_at')
    .in('entry_id', entryIds)
    .gte('exception_date', new Date().toISOString().slice(0, 10));
  if (error) throw error;
  return data ?? [];
}

export function getTodayEntries(entries: TimetableEntry[]) {
  const today = new Date().getDay();
  return entries
    .filter((e) => e.day_of_week === today)
    .sort((a, b) => a.start_time.localeCompare(b.start_time));
}

export function getCurrentOrNextLecture(entries: TimetableEntry[]) {
  const today = new Date().getDay();
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const todayEntries = entries
    .filter((e) => e.day_of_week === today)
    .sort((a, b) => a.start_time.localeCompare(b.start_time));

  for (const entry of todayEntries) {
    const [sh, sm] = entry.start_time.split(':').map(Number);
    const [eh, em] = entry.end_time.split(':').map(Number);
    const start = sh * 60 + sm;
    const end = eh * 60 + em;

    if (nowMinutes >= start && nowMinutes < end) {
      return { entry, status: 'now' as const, minutesUntil: 0 };
    }
    if (nowMinutes < start) {
      return { entry, status: 'upcoming' as const, minutesUntil: start - nowMinutes };
    }
  }

  return null;
}

export function formatTime(time: string) {
  const [h, m] = time.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0);
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function parseCsvTimetable(csv: string): TimetableEntryDraft[] {
  const lines = csv.trim().split('\n').slice(1);
  const dayMap: Record<string, number> = {
    sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tuesday: 2,
    wed: 3, wednesday: 3, thu: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6,
  };

  return lines
    .map((line) => {
      const cols = line.split(',').map((c) => c.trim());
      if (cols.length < 4) return null;
      const day = dayMap[cols[0].toLowerCase()] ?? 1;
      return {
        day_of_week: day,
        start_time: cols[1],
        end_time: cols[2],
        subject: cols[3],
        course_code: cols[4] || undefined,
        room: cols[5] || undefined,
        lecturer: cols[6] || undefined,
      };
    })
    .filter(Boolean) as TimetableEntryDraft[];
}

/** Parse a basic .ics calendar into timetable drafts (weekly by weekday of DTSTART). */
export function parseIcsTimetable(ics: string): TimetableEntryDraft[] {
  const blocks = ics.split('BEGIN:VEVENT');
  const entries: TimetableEntryDraft[] = [];

  for (const block of blocks.slice(1)) {
    const get = (key: string) => {
      const re = new RegExp(`${key}[^:]*:(.+)`);
      const m = block.match(re);
      return m?.[1]?.trim().replace(/\r/g, '') ?? '';
    };
    const dtStart = get('DTSTART');
    const dtEnd = get('DTEND');
    const summary = get('SUMMARY') || 'Class';
    const location = get('LOCATION') || undefined;
    const description = get('DESCRIPTION') || undefined;

    if (!dtStart || dtStart.length < 15) continue;

    // Formats: 20260915T080000 or 20260915T080000Z
    const y = Number(dtStart.slice(0, 4));
    const mo = Number(dtStart.slice(4, 6)) - 1;
    const d = Number(dtStart.slice(6, 8));
    const sh = Number(dtStart.slice(9, 11));
    const sm = Number(dtStart.slice(11, 13));
    const start = new Date(y, mo, d, sh, sm);

    let eh = sh + 1;
    let em = sm;
    if (dtEnd && dtEnd.length >= 15) {
      eh = Number(dtEnd.slice(9, 11));
      em = Number(dtEnd.slice(11, 13));
    }

    const pad = (n: number) => String(n).padStart(2, '0');
    entries.push({
      day_of_week: start.getDay(),
      start_time: `${pad(sh)}:${pad(sm)}`,
      end_time: `${pad(eh)}:${pad(em)}`,
      subject: summary,
      room: location,
      lecturer: description,
      reminder_minutes: 10,
    });
  }

  return entries;
}
