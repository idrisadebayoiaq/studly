import { supabase } from '@/lib/supabase';
import { cacheGet, cacheSet } from '@/lib/offline-cache';
import type {
  CourseAssignment,
  CourseExam,
  PastQuestion,
  PastQuestionInput,
  RevisionPlan,
  RevisionPlanInput,
  StudentAssignmentState,
  StudentExamState,
} from '@/types/academic';

function rpcError(error: { message: string } | null): never {
  throw new Error(error?.message ?? 'Request failed');
}

export async function fetchCourseAssignments(offeringId?: string) {
  let query = supabase
    .from('course_assignments')
    .select(
      'id, institution_id, course_offering_id, author_id, title, description, due_at, status, source_type, verification_status, published_at, created_at, updated_at'
    )
    .eq('status', 'published')
    .order('due_at', { ascending: true, nullsFirst: false });
  if (offeringId) query = query.eq('course_offering_id', offeringId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as CourseAssignment[];
}

export async function fetchMyCourseAssignments(userId: string) {
  try {
    const { data: enrollments, error: enError } = await supabase
      .from('course_enrollments')
      .select('course_offering_id')
      .eq('user_id', userId)
      .eq('status', 'enrolled');
    if (enError) throw enError;
    const offeringIds = (enrollments ?? []).map((row) => row.course_offering_id);
    if (!offeringIds.length) {
      await cacheSet(`course-assignments:${userId}`, [] as CourseAssignment[]);
      return [] as CourseAssignment[];
    }

    const { data, error } = await supabase
      .from('course_assignments')
      .select(
        'id, institution_id, course_offering_id, author_id, title, description, due_at, status, source_type, verification_status, published_at, created_at, updated_at'
      )
      .eq('status', 'published')
      .in('course_offering_id', offeringIds)
      .order('due_at', { ascending: true, nullsFirst: false });
    if (error) throw error;
    const rows = (data ?? []) as CourseAssignment[];
    await cacheSet(`course-assignments:${userId}`, rows);
    return rows;
  } catch {
    const cached = await cacheGet<CourseAssignment[]>(`course-assignments:${userId}`);
    if (cached) return cached;
    throw new Error('Unable to load assignments. Check your connection.');
  }
}

export async function fetchCourseAssignment(id: string) {
  const { data, error } = await supabase
    .from('course_assignments')
    .select(
      'id, institution_id, course_offering_id, author_id, title, description, due_at, status, source_type, verification_status, published_at, created_at, updated_at'
    )
    .eq('id', id)
    .single();
  if (error) throw error;
  return data as CourseAssignment;
}

export async function fetchAssignmentAttachments(assignmentId: string) {
  const { data, error } = await supabase
    .from('course_assignment_attachments')
    .select('id, assignment_id, media_asset_id, media_assets(id, original_filename, mime_type, storage_path, bucket)')
    .eq('assignment_id', assignmentId);
  if (error) throw error;
  return data ?? [];
}

export async function fetchMyAssignmentStates(userId: string) {
  const { data, error } = await supabase
    .from('student_assignment_state')
    .select(
      'assignment_id, institution_id, user_id, status, personal_notes, reminder_at, completed_at, created_at, updated_at'
    )
    .eq('user_id', userId);
  if (error) throw error;
  return (data ?? []) as StudentAssignmentState[];
}

export async function publishCourseAssignment(input: {
  offeringId: string;
  title: string;
  description?: string | null;
  dueAt?: string | null;
  mediaAssetIds?: string[];
}) {
  const { data, error } = await supabase.rpc('publish_course_assignment', {
    p_offering_id: input.offeringId,
    p_title: input.title,
    p_description: input.description ?? undefined,
    p_due_at: input.dueAt ?? undefined,
    p_media_asset_ids: input.mediaAssetIds ?? [],
  });
  if (error) rpcError(error);
  return data as CourseAssignment;
}

export async function archiveCourseAssignment(assignmentId: string) {
  const { data, error } = await supabase.rpc('archive_course_assignment', {
    p_assignment_id: assignmentId,
  });
  if (error) rpcError(error);
  return data as CourseAssignment;
}

export async function upsertStudentAssignmentState(input: {
  assignmentId: string;
  status: StudentAssignmentState['status'];
  personalNotes?: string | null;
  reminderAt?: string | null;
}) {
  const { data, error } = await supabase.rpc('upsert_student_assignment_state', {
    p_assignment_id: input.assignmentId,
    p_status: input.status,
    p_personal_notes: input.personalNotes ?? undefined,
    p_reminder_at: input.reminderAt ?? undefined,
  });
  if (error) rpcError(error);
  return data as StudentAssignmentState;
}

export async function fetchCourseExams(offeringId?: string) {
  let query = supabase
    .from('course_exams')
    .select(
      'id, institution_id, course_offering_id, author_id, title, exam_at, location, topics, notes, status, source_type, verification_status, published_at, created_at, updated_at'
    )
    .eq('status', 'published')
    .order('exam_at', { ascending: true });
  if (offeringId) query = query.eq('course_offering_id', offeringId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as CourseExam[];
}

export async function fetchMyCourseExams(userId: string) {
  try {
    const { data: enrollments, error: enError } = await supabase
      .from('course_enrollments')
      .select('course_offering_id')
      .eq('user_id', userId)
      .eq('status', 'enrolled');
    if (enError) throw enError;
    const offeringIds = (enrollments ?? []).map((row) => row.course_offering_id);
    if (!offeringIds.length) {
      await cacheSet(`course-exams:${userId}`, [] as CourseExam[]);
      return [] as CourseExam[];
    }

    const { data, error } = await supabase
      .from('course_exams')
      .select(
        'id, institution_id, course_offering_id, author_id, title, exam_at, location, topics, notes, status, source_type, verification_status, published_at, created_at, updated_at'
      )
      .eq('status', 'published')
      .in('course_offering_id', offeringIds)
      .order('exam_at', { ascending: true });
    if (error) throw error;
    const rows = (data ?? []) as CourseExam[];
    await cacheSet(`course-exams:${userId}`, rows);
    return rows;
  } catch {
    const cached = await cacheGet<CourseExam[]>(`course-exams:${userId}`);
    if (cached) return cached;
    throw new Error('Unable to load exams. Check your connection.');
  }
}

export async function fetchCourseExam(id: string) {
  const { data, error } = await supabase
    .from('course_exams')
    .select(
      'id, institution_id, course_offering_id, author_id, title, exam_at, location, topics, notes, status, source_type, verification_status, published_at, created_at, updated_at'
    )
    .eq('id', id)
    .single();
  if (error) throw error;
  return data as CourseExam;
}

export async function fetchMyExamStates(userId: string) {
  const { data, error } = await supabase
    .from('student_exam_state')
    .select(
      'exam_id, institution_id, user_id, status, personal_notes, reminder_at, completed_at, created_at, updated_at'
    )
    .eq('user_id', userId);
  if (error) throw error;
  return (data ?? []) as StudentExamState[];
}

export async function publishCourseExam(input: {
  offeringId: string;
  title: string;
  examAt: string;
  location?: string | null;
  topics?: string | null;
  notes?: string | null;
}) {
  const { data, error } = await supabase.rpc('publish_course_exam', {
    p_offering_id: input.offeringId,
    p_title: input.title,
    p_exam_at: input.examAt,
    p_location: input.location ?? undefined,
    p_topics: input.topics ?? undefined,
    p_notes: input.notes ?? undefined,
  });
  if (error) rpcError(error);
  return data as CourseExam;
}

export async function archiveCourseExam(examId: string) {
  const { data, error } = await supabase.rpc('archive_course_exam', { p_exam_id: examId });
  if (error) rpcError(error);
  return data as CourseExam;
}

export async function upsertStudentExamState(input: {
  examId: string;
  status: StudentExamState['status'];
  personalNotes?: string | null;
  reminderAt?: string | null;
}) {
  const { data, error } = await supabase.rpc('upsert_student_exam_state', {
    p_exam_id: input.examId,
    p_status: input.status,
    p_personal_notes: input.personalNotes ?? undefined,
    p_reminder_at: input.reminderAt ?? undefined,
  });
  if (error) rpcError(error);
  return data as StudentExamState;
}

export async function fetchRevisionPlans(userId: string) {
  const { data, error } = await supabase
    .from('revision_plans')
    .select(
      'id, user_id, course_offering_id, title, target_exam_at, plan_notes, status, created_at, updated_at'
    )
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as RevisionPlan[];
}

export async function fetchRevisionPlan(id: string) {
  const { data, error } = await supabase
    .from('revision_plans')
    .select(
      'id, user_id, course_offering_id, title, target_exam_at, plan_notes, status, created_at, updated_at'
    )
    .eq('id', id)
    .single();
  if (error) throw error;
  return data as RevisionPlan;
}

export async function createRevisionPlan(userId: string, input: RevisionPlanInput) {
  const { data, error } = await supabase
    .from('revision_plans')
    .insert({ ...input, user_id: userId })
    .select()
    .single();
  if (error) throw error;
  return data as RevisionPlan;
}

export async function updateRevisionPlan(id: string, input: Partial<RevisionPlanInput>) {
  const { data, error } = await supabase.from('revision_plans').update(input).eq('id', id).select().single();
  if (error) throw error;
  return data as RevisionPlan;
}

export async function deleteRevisionPlan(id: string) {
  const { error } = await supabase.from('revision_plans').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchPastQuestions(userId: string) {
  try {
    const { data, error } = await supabase
      .from('past_questions')
      .select(
        'id, user_id, course_offering_id, title, exam_year, question_text, notes, media_asset_id, created_at, updated_at'
      )
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });
    if (error) throw error;
    const rows = (data ?? []) as PastQuestion[];
    await cacheSet(`past-questions:${userId}`, rows);
    return rows;
  } catch {
    const cached = await cacheGet<PastQuestion[]>(`past-questions:${userId}`);
    if (cached) return cached;
    throw new Error('Unable to load past questions. Check your connection.');
  }
}

export async function fetchPastQuestion(id: string) {
  const { data, error } = await supabase
    .from('past_questions')
    .select(
      'id, user_id, course_offering_id, title, exam_year, question_text, notes, media_asset_id, created_at, updated_at'
    )
    .eq('id', id)
    .single();
  if (error) throw error;
  return data as PastQuestion;
}

export async function createPastQuestion(userId: string, input: PastQuestionInput) {
  const { data, error } = await supabase
    .from('past_questions')
    .insert({ ...input, user_id: userId })
    .select()
    .single();
  if (error) throw error;
  return data as PastQuestion;
}

export async function updatePastQuestion(id: string, input: Partial<PastQuestionInput>) {
  const { data, error } = await supabase.from('past_questions').update(input).eq('id', id).select().single();
  if (error) throw error;
  return data as PastQuestion;
}

export async function deletePastQuestion(id: string) {
  const { error } = await supabase.from('past_questions').delete().eq('id', id);
  if (error) throw error;
}
