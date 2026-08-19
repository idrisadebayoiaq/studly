import { supabase } from '@/lib/supabase';

export type AcademicAnnouncementScope =
  | 'institution'
  | 'faculty'
  | 'department'
  | 'programme'
  | 'course';

export type AcademicAnnouncementCategory =
  | 'general'
  | 'urgent'
  | 'schedule_change'
  | 'deadline'
  | 'event';

export type AcademicAnnouncement = {
  id: string;
  institution_id: string;
  scope_type: AcademicAnnouncementScope;
  faculty_id: string | null;
  department_id: string | null;
  programme_id: string | null;
  course_offering_id: string | null;
  author_id: string;
  title: string;
  body: string;
  category: AcademicAnnouncementCategory;
  status: 'published' | 'archived';
  published_at: string;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
  institutions?: { id: string; name: string } | null;
  faculties?: { id: string; name: string } | null;
  departments?: { id: string; name: string } | null;
  programmes?: { id: string; name: string } | null;
  course_offerings?: {
    id: string;
    section: string;
    academic_courses: { code: string; title: string } | null;
  } | null;
  academic_announcement_attachments?: AcademicAnnouncementAttachment[];
};

export type AcademicAnnouncementAttachment = {
  id: string;
  media_asset_id: string;
  media_assets: {
    id: string;
    bucket: string | null;
    storage_path: string | null;
    original_filename: string | null;
    mime_type: string | null;
  } | null;
};

const announcementSelect = `
  *,
  institutions(id, name),
  faculties(id, name),
  departments(id, name),
  programmes(id, name),
  course_offerings(
    id, section,
    academic_courses(code, title)
  ),
  academic_announcement_attachments(
    id, media_asset_id,
    media_assets(id, bucket, storage_path, original_filename, mime_type)
  )
`;

export async function fetchAcademicAnnouncements() {
  const { data, error } = await supabase
    .from('academic_announcements')
    .select(announcementSelect)
    .eq('status', 'published')
    .order('published_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as unknown as AcademicAnnouncement[];
}

export async function fetchAcademicAnnouncement(id: string) {
  const { data, error } = await supabase
    .from('academic_announcements')
    .select(announcementSelect)
    .eq('id', id)
    .single();
  if (error) throw error;
  return data as unknown as AcademicAnnouncement;
}

export async function publishAcademicAnnouncement(input: {
  institutionId: string;
  scopeType: AcademicAnnouncementScope;
  scopeId?: string;
  title: string;
  body: string;
  category: AcademicAnnouncementCategory;
  expiresAt?: string;
  mediaAssetIds?: string[];
}) {
  const { data, error } = await supabase.rpc('publish_academic_announcement', {
    p_institution_id: input.institutionId,
    p_scope_type: input.scopeType,
    // Institution scope intentionally passes SQL NULL for the polymorphic scope target.
    p_scope_id: input.scopeId ?? (null as unknown as string),
    p_title: input.title.trim(),
    p_body: input.body.trim(),
    p_category: input.category,
    p_expires_at: input.expiresAt ?? (null as unknown as string),
    p_media_asset_ids: input.mediaAssetIds ?? [],
  });
  if (error) throw error;
  return data as unknown as AcademicAnnouncement;
}

export async function archiveAcademicAnnouncement(id: string) {
  const { data, error } = await supabase.rpc('archive_academic_announcement', {
    p_announcement_id: id,
  });
  if (error) throw error;
  return data as unknown as AcademicAnnouncement;
}

export async function getAcademicAttachmentUrl(attachment: AcademicAnnouncementAttachment) {
  const asset = attachment.media_assets;
  if (!asset?.bucket || !asset.storage_path) throw new Error('Attachment is unavailable.');
  const { data: allowed, error: deliverError } = await supabase.rpc('can_deliver_media_asset', {
    p_media_asset_id: asset.id,
  });
  if (deliverError) throw deliverError;
  if (!allowed) throw new Error('This attachment is not available.');
  const { data, error } = await supabase.storage
    .from(asset.bucket)
    .createSignedUrl(asset.storage_path, 15 * 60);
  if (error) throw error;
  return data.signedUrl;
}

export async function fetchCourseMeeting(meetingId: string) {
  const { data, error } = await supabase
    .from('course_meetings')
    .select('*, course_offerings(*, academic_courses(code, title))')
    .eq('id', meetingId)
    .single();
  if (error) throw error;
  return data;
}

export async function changeCourseSchedule(input: {
  meetingId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  timezone: string;
  room?: string;
  reason: string;
  title: string;
  body: string;
  expiresAt?: string;
  mediaAssetIds?: string[];
}) {
  const { data, error } = await supabase.rpc('change_course_schedule', {
    p_meeting_id: input.meetingId,
    p_day_of_week: input.dayOfWeek,
    p_start_time: input.startTime,
    p_end_time: input.endTime,
    p_timezone: input.timezone,
    p_room: input.room ?? '',
    p_reason: input.reason.trim(),
    p_title: input.title.trim(),
    p_body: input.body.trim(),
    p_expires_at: input.expiresAt ?? (null as unknown as string),
    p_media_asset_ids: input.mediaAssetIds ?? [],
  });
  if (error) throw error;
  return data;
}
