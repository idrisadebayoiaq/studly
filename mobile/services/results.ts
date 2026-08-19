import { supabase } from '@/lib/supabase';
import { cacheGet, cacheRemove, cacheSet } from '@/lib/offline-cache';
import type {
  AcademicMilestone,
  AcademicProgression,
  AcademicSummary,
  GradingScale,
  MilestoneInput,
  ProgressionInput,
  RawAcademicSummary,
  ResultReport,
  ResultSet,
  StudentResultSetInput,
  VerifiedMilestoneInput,
  VerifiedProgressionInput,
  VerifiedResultSetInput,
} from '@/types/results';

// Generated DB types may lag Phase 11. All temporary table/RPC casts live here.
type UntypedClient = {
  from: (table: string) => any;
  rpc: (name: string, args?: Record<string, unknown>) => PromiseLike<{
    data: unknown;
    error: { message: string } | null;
  }>;
};
const db = supabase as unknown as UntypedClient;
const cacheKey = (userId: string) => `phase11:results:${userId}`;

async function rpc<T>(name: string, args: Record<string, unknown> = {}) {
  const { data, error } = await db.rpc(name, args);
  if (error) throw new Error(error.message);
  return (Array.isArray(data) ? data[0] : data) as T;
}

export async function fetchGradingScales(institutionId?: string | null) {
  let query = db
    .from('grading_scales')
    .select('*, bands:grading_scale_bands(*)')
    .eq('status', 'active')
    .order('name');
  query = institutionId
    ? query.or(`institution_id.eq.${institutionId},institution_id.is.null`)
    : query.is('institution_id', null);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as GradingScale[];
}

export async function fetchInstitutionGradingScales(institutionId: string) {
  const { data, error } = await db
    .from('grading_scales')
    .select('*, bands:grading_scale_bands(*)')
    .eq('institution_id', institutionId)
    .order('name');
  if (error) throw error;
  return (data ?? []) as GradingScale[];
}

const resultSelect =
  '*, items:result_items(*), grading_scale:grading_scales(*, bands:grading_scale_bands(*)), institutions(name), academic_sessions(name), semesters(name), levels(name), programmes(name)';

function normalizeResult(row: any): ResultSet {
  const items = (row.items ?? []) as ResultSet['items'];
  const totalCredits = items.reduce((sum, item) => sum + Number(item.credit_units), 0);
  const totalQualityPoints = items.reduce(
    (sum, item) => sum + Number(item.credit_units) * Number(item.grade_points),
    0
  );
  return {
    ...row,
    items,
    total_credits: totalCredits,
    total_quality_points: totalQualityPoints,
    semester_gpa: totalCredits ? totalQualityPoints / totalCredits : 0,
    institution_name: row.institutions?.name ?? null,
    session_name: row.academic_sessions?.name ?? null,
    semester_name: row.semesters?.name ?? null,
    level_name: row.levels?.name ?? null,
    programme_name: row.programmes?.name ?? null,
  };
}

export async function fetchMyResultSets(userId: string): Promise<ResultSet[]> {
  try {
    const { data, error } = await db
      .from('result_sets')
      .select(resultSelect)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    const results = (data ?? []).map(normalizeResult);
    await cacheSet(cacheKey(userId), results);
    return results;
  } catch {
    const cached = await cacheGet<ResultSet[]>(cacheKey(userId));
    if (cached) return cached;
    throw new Error('Unable to load academic results. Check your connection.');
  }
}
export const fetchResultSets = fetchMyResultSets;

export async function fetchResultSet(id: string, userId?: string) {
  try {
    const { data, error } = await db.from('result_sets').select(resultSelect).eq('id', id).single();
    if (error) throw error;
    return normalizeResult(data);
  } catch {
    const cached = userId ? await cacheGet<ResultSet[]>(cacheKey(userId)) : null;
    const match = cached?.find((item) => item.id === id);
    if (match) return match;
    throw new Error('Unable to load this result.');
  }
}

function resultArgs(input: StudentResultSetInput) {
  return {
    p_institution_id: input.institution_id,
    p_programme_id: input.programme_id,
    p_academic_session_id: input.academic_session_id,
    p_semester_id: input.semester_id,
    p_level_id: input.level_id,
    p_grading_scale_id: input.grading_scale_id,
    p_title: input.title.trim(),
    p_items: input.items,
  };
}
export const createStudentResultSet = (input: StudentResultSetInput) =>
  rpc<ResultSet>('create_student_result_set', resultArgs(input));
export const updateStudentResultSet = (id: string, input: StudentResultSetInput) =>
  rpc<ResultSet>('update_student_result_set', {
    p_result_set_id: id,
    p_title: input.title.trim(),
    p_items: input.items,
  });
export async function deleteStudentResultSet(id: string, userId?: string) {
  await rpc('delete_student_result_set', { p_result_set_id: id });
  if (userId) await cacheRemove(cacheKey(userId));
}
export const publishVerifiedResultSet = (input: VerifiedResultSetInput) =>
  rpc<ResultSet>('publish_verified_result_set', {
    p_target_user_id: input.user_id,
    ...resultArgs(input),
  });

export async function fetchMyProgressions(userId: string) {
  const { data, error } = await db
    .from('academic_progressions')
    .select('*, programmes(name), levels(name), academic_sessions(name)')
    .eq('user_id', userId)
    .order('started_on', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row: any) => ({
    ...row,
    programme_name: row.programmes?.name ?? null,
    level_name: row.levels?.name ?? null,
    session_name: row.academic_sessions?.name ?? null,
  })) as AcademicProgression[];
}
export const fetchProgressions = fetchMyProgressions;

function progressionArgs(input: ProgressionInput) {
  return {
    p_institution_id: input.institution_id,
    p_programme_id: input.programme_id,
    p_academic_session_id: input.academic_session_id,
    p_semester_id: input.semester_id,
    p_level_id: input.level_id,
    p_progression_status: input.status,
    p_started_on: input.started_on ?? null,
    p_completed_on: input.completed_on ?? null,
    p_notes: input.notes?.trim() || null,
  };
}
export const createStudentProgression = (input: ProgressionInput) =>
  rpc<AcademicProgression>('create_student_progression', progressionArgs(input));
export const updateStudentProgression = (id: string, input: ProgressionInput) =>
  rpc<AcademicProgression>('update_student_progression', {
    p_progression_id: id,
    p_progression_status: input.status,
    p_started_on: input.started_on ?? null,
    p_completed_on: input.completed_on ?? null,
    p_notes: input.notes?.trim() || null,
  });
export const deleteStudentProgression = (id: string) =>
  rpc('delete_student_progression', { p_progression_id: id });
export const publishVerifiedProgression = (input: VerifiedProgressionInput) =>
  rpc<AcademicProgression>('publish_verified_progression', {
    p_target_user_id: input.user_id,
    ...progressionArgs(input),
  });

export async function fetchMyMilestones(userId: string) {
  const { data, error } = await db
    .from('academic_milestones')
    .select(
      'id, user_id, institution_id, programme_id, level_id, academic_session_id, semester_id, title, description, achieved_on, milestone_type, source_type, verification_status, verified_by, verified_at, created_at, updated_at'
    )
    .eq('user_id', userId)
    .order('achieved_on', { ascending: false });
  if (error) throw error;
  return (data ?? []) as AcademicMilestone[];
}
export const fetchMilestones = fetchMyMilestones;

function milestoneArgs(input: MilestoneInput) {
  return {
    p_institution_id: input.institution_id,
    p_programme_id: input.programme_id,
    p_academic_session_id: input.academic_session_id,
    p_semester_id: input.semester_id,
    p_level_id: input.level_id,
    p_milestone_type: input.milestone_type,
    p_title: input.title.trim(),
    p_description: input.description?.trim() || null,
    p_achieved_on: input.achieved_on,
  };
}
export const createStudentMilestone = (input: MilestoneInput) =>
  rpc<AcademicMilestone>('create_student_milestone', milestoneArgs(input));
export const updateStudentMilestone = (id: string, input: MilestoneInput) =>
  rpc<AcademicMilestone>('update_student_milestone', {
    p_milestone_id: id,
    p_milestone_type: input.milestone_type,
    p_title: input.title.trim(),
    p_description: input.description?.trim() || null,
    p_achieved_on: input.achieved_on,
  });
export const deleteStudentMilestone = (id: string) =>
  rpc('delete_student_milestone', { p_milestone_id: id });
export const publishVerifiedMilestone = (input: VerifiedMilestoneInput) =>
  rpc<AcademicMilestone>('publish_verified_milestone', {
    p_target_user_id: input.user_id,
    ...milestoneArgs(input),
  });

export async function fetchMyResultReports(userId: string) {
  const { data, error } = await db
    .from('result_reports')
    .select('id, user_id, created_by, result_set_ids, snapshot, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row: any) => ({
    ...row,
    snapshot: row.snapshot ?? { generated_at: row.created_at, summary: { user_id: userId, semesters: [], cumulative: [] }, result_sets: [] },
  })) as ResultReport[];
}
export const fetchResultReports = fetchMyResultReports;
export const createResultReport = (resultSetIds?: string[]) =>
  rpc<ResultReport>('create_result_report', {
    p_result_set_ids: resultSetIds?.length ? resultSetIds : null,
  });

export async function getMyAcademicSummary() {
  const raw = await rpc<RawAcademicSummary>('get_my_academic_summary');
  const cumulative =
    raw.cumulative.find((item) => item.source_type === 'institution_verified') ??
    raw.cumulative.find((item) => item.source_type === 'student_entered');
  const latest = raw.semesters.at(-1);
  return {
    gpa: {
      semester_gpa: latest?.gpa ?? 0,
      semester_credits: latest?.credit_units ?? 0,
      weighted_cgpa: cumulative?.cgpa ?? 0,
      cumulative_credits: cumulative?.credit_units ?? 0,
      cumulative_quality_points: 0,
      result_set_count: raw.semesters.length,
      scale_maximum_point: null,
    },
    result_sets: [],
    progressions: [],
    milestones: [],
    generated_at: new Date().toISOString(),
  } satisfies AcademicSummary;
}

export async function searchInstitutionStudents(institutionId: string, search: string) {
  const { data, error } = await db
    .from('profile_affiliations')
    .select('user_id, institution_identifier, profiles:user_id(id, display_name, username)')
    .eq('institution_id', institutionId)
    .eq('affiliation_type', 'student')
    .eq('status', 'verified')
    .limit(30);
  if (error) throw error;
  const term = search.trim().toLowerCase();
  return (data ?? []).filter((row: any) =>
    !term || [row.profiles?.display_name, row.profiles?.username, row.institution_identifier]
      .some((value) => value?.toLowerCase().includes(term))
  );
}
