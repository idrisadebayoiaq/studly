import { supabase } from '@/lib/supabase';
import type { TablesInsert } from '@/types/database';

export type CourseOfferingSummary = {
  id: string;
  institution_id: string;
  course_id: string;
  academic_session_id: string;
  semester_id: string;
  programme_id: string;
  level_id: string;
  section: string;
  capacity: number | null;
  join_policy: 'open' | 'code' | 'approval' | 'admin_only';
  status: string;
  academic_courses: {
    id: string;
    code: string;
    title: string;
    description: string | null;
    credit_units: number | null;
  };
  programmes: { id: string; name: string } | null;
  levels: { id: string; name: string } | null;
  semesters: { id: string; name: string; starts_on: string; ends_on: string } | null;
  academic_sessions: { id: string; name: string } | null;
  course_enrollments?: CourseEnrollment[];
};

export type CourseEnrollment = {
  id: string;
  institution_id: string;
  course_offering_id: string;
  user_id: string;
  status: 'requested' | 'enrolled' | 'rejected' | 'withdrawn' | 'removed';
  enrollment_source: 'open' | 'join_code' | 'approval' | 'admin';
  requested_at: string;
  enrolled_at: string | null;
  course_offerings?: CourseOfferingSummary;
};

export type CourseMaterial = {
  id: string;
  title: string;
  description: string | null;
  material_type: string;
  status: string;
  created_at: string;
  media_assets: {
    id: string;
    bucket: string | null;
    storage_path: string | null;
    original_filename: string | null;
    mime_type: string | null;
  } | null;
};

export type CourseMeeting = {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  timezone: string;
  room: string | null;
  meeting_type: string;
  starts_on: string | null;
  ends_on: string | null;
};

const offeringSelect = `
  *,
  academic_courses(id, code, title, description, credit_units),
  programmes(id, name),
  levels(id, name),
  semesters(id, name, starts_on, ends_on),
  academic_sessions(id, name),
  course_enrollments(id, user_id, status, enrollment_source, requested_at, enrolled_at)
`;

export async function fetchCourseCatalog() {
  const { data, error } = await supabase
    .from('course_offerings')
    .select(offeringSelect)
    .in('status', ['open', 'active'])
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as unknown as CourseOfferingSummary[];
}

export async function fetchMyCourseEnrollments(userId: string) {
  const { data, error } = await supabase
    .from('course_enrollments')
    .select(`
      *,
      course_offerings(
        *,
        academic_courses(id, code, title, description, credit_units),
        programmes(id, name),
        levels(id, name),
        semesters(id, name, starts_on, ends_on),
        academic_sessions(id, name)
      )
    `)
    .eq('user_id', userId)
    .in('status', ['requested', 'enrolled'])
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as CourseEnrollment[];
}

export async function fetchCourseOffering(offeringId: string) {
  const { data, error } = await supabase
    .from('course_offerings')
    .select(offeringSelect)
    .eq('id', offeringId)
    .single();
  if (error) throw error;
  return data as unknown as CourseOfferingSummary;
}

export async function requestCourseEnrollment(offeringId: string) {
  const { data, error } = await supabase.rpc('request_course_enrollment', {
    p_offering_id: offeringId,
  });
  if (error) throw error;
  return data as unknown as CourseEnrollment;
}

export async function redeemCourseJoinCode(code: string) {
  const { data, error } = await supabase.rpc('redeem_course_join_code', {
    p_code: code.trim().toUpperCase(),
  });
  if (error) throw error;
  return data as unknown as CourseEnrollment;
}

export async function fetchCourseMaterials(offeringId: string) {
  const { data, error } = await supabase
    .from('course_materials')
    .select(`
      id, title, description, material_type, status, created_at,
      media_assets(id, bucket, storage_path, original_filename, mime_type)
    `)
    .eq('course_offering_id', offeringId)
    .eq('status', 'published')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as CourseMaterial[];
}

export async function getCourseMaterialUrl(material: CourseMaterial) {
  const asset = material.media_assets;
  if (!asset?.bucket || !asset.storage_path) throw new Error('Material file is unavailable.');
  const { data: allowed, error: deliverError } = await supabase.rpc('can_deliver_media_asset', {
    p_media_asset_id: asset.id,
  });
  if (deliverError) throw deliverError;
  if (!allowed) throw new Error('This file is not available.');
  const { data, error } = await supabase.storage
    .from(asset.bucket)
    .createSignedUrl(asset.storage_path, 15 * 60);
  if (error) throw error;
  return data.signedUrl;
}

export async function fetchCourseMeetings(offeringId: string) {
  const { data, error } = await supabase
    .from('course_meetings')
    .select(
      'id, day_of_week, start_time, end_time, timezone, room, meeting_type, starts_on, ends_on, created_at, updated_at'
    )
    .eq('course_offering_id', offeringId)
    .order('day_of_week')
    .order('start_time');
  if (error) throw error;
  return (data ?? []) as unknown as CourseMeeting[];
}

export async function fetchCourseStaff(offeringId: string) {
  const { data, error } = await supabase
    .from('course_staff_assignments')
    .select('id, user_id, staff_role, status')
    .eq('course_offering_id', offeringId)
    .eq('status', 'active')
    .order('staff_role');
  if (error) throw error;
  return data ?? [];
}

export async function createAcademicCourse(input: TablesInsert<'academic_courses'>) {
  const { data, error } = await supabase
    .from('academic_courses')
    .insert(input)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function fetchInstitutionCourseAdminData(institutionId: string) {
  const [courses, offerings] = await Promise.all([
    supabase
      .from('academic_courses')
      .select(
        'id, institution_id, department_id, code, title, description, credit_units, status, created_at, updated_at'
      )
      .eq('institution_id', institutionId)
      .order('code'),
    supabase
      .from('course_offerings')
      .select(offeringSelect)
      .eq('institution_id', institutionId)
      .order('created_at', { ascending: false }),
  ]);
  if (courses.error) throw courses.error;
  if (offerings.error) throw offerings.error;
  return {
    courses: courses.data ?? [],
    offerings: (offerings.data ?? []) as unknown as CourseOfferingSummary[],
  };
}

export async function createCourseOffering(input: TablesInsert<'course_offerings'>) {
  const { data, error } = await supabase
    .from('course_offerings')
    .insert(input)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function createCourseJoinCode(input: {
  offeringId: string;
  expiresAt: string;
  maxUses?: number;
}) {
  const { data, error } = await supabase.rpc('create_course_join_code', {
    p_offering_id: input.offeringId,
    p_expires_at: input.expiresAt,
    p_max_uses: input.maxUses,
  });
  if (error) throw error;
  return data as string;
}

export async function fetchPendingCourseEnrollments(offeringId: string) {
  const { data, error } = await supabase
    .from('course_enrollments')
    .select(
      'id, institution_id, course_offering_id, user_id, status, enrollment_source, requested_at, enrolled_at, created_at, updated_at'
    )
    .eq('course_offering_id', offeringId)
    .eq('status', 'requested')
    .order('requested_at');
  if (error) throw error;
  return (data ?? []) as unknown as CourseEnrollment[];
}

export async function reviewCourseEnrollment(
  enrollmentId: string,
  decision: 'enrolled' | 'rejected'
) {
  const { data, error } = await supabase.rpc('review_course_enrollment', {
    p_enrollment_id: enrollmentId,
    p_decision: decision,
  });
  if (error) throw error;
  return data as unknown as CourseEnrollment;
}

export async function assignCourseStaff(input: {
  offeringId: string;
  userId: string;
  role: 'lecturer' | 'teaching_assistant' | 'course_representative';
}) {
  const { data, error } = await supabase.rpc('assign_course_staff', {
    p_offering_id: input.offeringId,
    p_user_id: input.userId,
    p_staff_role: input.role,
  });
  if (error) throw error;
  return data;
}

export async function withdrawCourseEnrollment(enrollmentId: string) {
  const { data, error } = await supabase.rpc('withdraw_course_enrollment', {
    p_enrollment_id: enrollmentId,
  });
  if (error) throw error;
  return data as unknown as CourseEnrollment;
}

export async function revokeCourseJoinCode(codeId: string) {
  const { data, error } = await supabase.rpc('revoke_course_join_code', {
    p_code_id: codeId,
  });
  if (error) throw error;
  return data;
}

export async function endCourseStaffAssignment(assignmentId: string) {
  const { data, error } = await supabase.rpc('end_course_staff_assignment', {
    p_assignment_id: assignmentId,
  });
  if (error) throw error;
  return data;
}

export async function adminEnrollStudent(offeringId: string, userId: string) {
  const { data, error } = await supabase.rpc('admin_enroll_student', {
    p_offering_id: offeringId,
    p_user_id: userId,
  });
  if (error) throw error;
  return data as unknown as CourseEnrollment;
}

export async function fetchActiveCourseJoinCodes(offeringId: string) {
  const { data, error } = await supabase
    .from('course_join_codes')
    .select('id, code_hint, max_uses, use_count, expires_at, status, created_at')
    .eq('course_offering_id', offeringId)
    .eq('status', 'active')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function publishCourseMaterial(input: {
  institutionId: string;
  offeringId: string;
  mediaAssetId: string;
  title: string;
  description?: string;
  materialType?: 'document' | 'slide' | 'video' | 'audio' | 'link' | 'other';
  userId: string;
}) {
  const { data, error } = await supabase
    .from('course_materials')
    .insert({
      institution_id: input.institutionId,
      course_offering_id: input.offeringId,
      media_asset_id: input.mediaAssetId,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      material_type: input.materialType ?? 'document',
      status: 'published',
      published_by: input.userId,
      published_at: new Date().toISOString(),
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function createCourseMeeting(input: {
  institutionId: string;
  offeringId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  timezone: string;
  room?: string;
  meetingType?: 'lecture' | 'tutorial' | 'laboratory' | 'seminar' | 'online';
  startsOn?: string;
  endsOn?: string;
  userId: string;
}) {
  const { data, error } = await supabase
    .from('course_meetings')
    .insert({
      institution_id: input.institutionId,
      course_offering_id: input.offeringId,
      day_of_week: input.dayOfWeek,
      start_time: input.startTime,
      end_time: input.endTime,
      timezone: input.timezone,
      room: input.room?.trim() || null,
      meeting_type: input.meetingType ?? 'lecture',
      starts_on: input.startsOn || null,
      ends_on: input.endsOn || null,
      created_by: input.userId,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export type CourseNotice = {
  id: string;
  institution_id: string;
  course_offering_id: string;
  author_id: string;
  title: string;
  body: string;
  status: 'published' | 'archived';
  created_at: string;
  updated_at: string;
};

export async function listMyManagedOfferings() {
  const { data, error } = await supabase.rpc('list_my_managed_offerings');
  if (error) throw error;
  const rows = (data ?? []) as { id: string }[];
  if (!rows.length) return [] as CourseOfferingSummary[];
  const { data: offerings, error: offeringError } = await supabase
    .from('course_offerings')
    .select(offeringSelect)
    .in(
      'id',
      rows.map((row) => row.id)
    )
    .order('updated_at', { ascending: false });
  if (offeringError) throw offeringError;
  return (offerings ?? []) as unknown as CourseOfferingSummary[];
}

export async function fetchEnrolledCourseStudents(offeringId: string) {
  const { data, error } = await supabase
    .from('course_enrollments')
    .select(
      'id, institution_id, course_offering_id, user_id, status, enrollment_source, requested_at, enrolled_at, created_at, updated_at'
    )
    .eq('course_offering_id', offeringId)
    .eq('status', 'enrolled')
    .order('enrolled_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as CourseEnrollment[];
}

export async function fetchCourseNotices(offeringId: string) {
  const { data, error } = await supabase
    .from('course_notices')
    .select(
      'id, institution_id, course_offering_id, author_id, title, body, status, created_at, updated_at'
    )
    .eq('course_offering_id', offeringId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as CourseNotice[];
}

export async function publishCourseNotice(input: {
  offeringId: string;
  title: string;
  body: string;
}) {
  const { data, error } = await supabase.rpc('publish_course_notice', {
    p_offering_id: input.offeringId,
    p_title: input.title,
    p_body: input.body,
  });
  if (error) throw error;
  return data as unknown as CourseNotice;
}

export async function archiveCourseNotice(noticeId: string) {
  const { data, error } = await supabase.rpc('archive_course_notice', {
    p_notice_id: noticeId,
  });
  if (error) throw error;
  return data as unknown as CourseNotice;
}
