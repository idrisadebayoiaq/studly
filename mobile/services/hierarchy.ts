import { supabase } from '@/lib/supabase';
import type { Tables, TablesInsert, TablesUpdate } from '@/types/database';

export type InstitutionRequest = Tables<'institution_requests'>;
export type Institution = Tables<'institutions'>;
export type Faculty = Tables<'faculties'>;
export type Department = Tables<'departments'>;
export type Programme = Tables<'programmes'>;
export type AcademicLevel = Tables<'levels'>;
export type AcademicSession = Tables<'academic_sessions'>;
export type Semester = Tables<'semesters'>;

export async function searchInstitutions(search = '') {
  let query = supabase
    .from('institutions')
    .select(
      'id, name, normalized_name, city, country_code, domain, status, metadata, created_by, created_at, updated_at, verified_at, verified_by'
    )
    .eq('status', 'active')
    .order('name')
    .limit(50);
  if (search.trim()) query = query.ilike('name', `%${search.trim()}%`);
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function fetchMyInstitutionRequests(userId: string) {
  const { data, error } = await supabase
    .from('institution_requests')
    .select(
      'id, requester_id, proposed_name, country_code, city, domain, evidence_media_id, matched_institution_id, status, review_notes, reviewed_at, reviewed_by, created_at, updated_at'
    )
    .eq('requester_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function fetchPendingInstitutionRequests() {
  const { data, error } = await supabase
    .from('institution_requests')
    .select(
      'id, requester_id, proposed_name, country_code, city, domain, evidence_media_id, matched_institution_id, status, review_notes, reviewed_at, reviewed_by, created_at, updated_at'
    )
    .eq('status', 'pending')
    .order('created_at');
  if (error) throw error;
  return data ?? [];
}

export async function fetchPendingAffiliations(institutionId: string) {
  const { data, error } = await supabase
    .from('profile_affiliations')
    .select(
      'id, user_id, institution_id, affiliation_type, faculty_id, department_id, programme_id, level_id, academic_session_id, semester_id, institution_identifier, status, verification_metadata, verified_at, verified_by, valid_from, valid_to, created_at, updated_at'
    )
    .eq('institution_id', institutionId)
    .eq('status', 'pending')
    .order('created_at');
  if (error) throw error;
  return data ?? [];
}

export async function submitInstitutionRequest(input: {
  name: string;
  countryCode: string;
  city?: string;
  domain?: string;
  evidenceMediaId?: string;
}) {
  const { data, error } = await supabase.rpc('submit_institution_request', {
    p_name: input.name.trim(),
    p_country_code: input.countryCode.trim().toUpperCase(),
    p_city: input.city?.trim() || undefined,
    p_domain: input.domain?.trim() || undefined,
    p_evidence_media_id: input.evidenceMediaId || undefined,
  });
  if (error) throw error;
  return data as string;
}

export async function reviewInstitutionRequest(input: {
  requestId: string;
  decision: 'approved' | 'rejected' | 'duplicate';
  notes?: string;
  grantRequesterAdmin?: boolean;
}) {
  const { data, error } = await supabase.rpc('review_institution_request', {
    p_request_id: input.requestId,
    p_decision: input.decision,
    p_review_notes: input.notes?.trim() || undefined,
    p_grant_requester_admin: input.grantRequesterAdmin ?? false,
  });
  if (error) throw error;
  return data;
}

export async function fetchInstitutionHierarchy(institutionId: string) {
  const [institution, faculties, departments, programmes, levels, sessions, semesters] =
    await Promise.all([
      supabase
        .from('institutions')
        .select(
          'id, name, normalized_name, city, country_code, domain, status, metadata, created_by, created_at, updated_at, verified_at, verified_by'
        )
        .eq('id', institutionId)
        .single(),
      supabase
        .from('faculties')
        .select('id, institution_id, name, code, status, created_at, updated_at')
        .eq('institution_id', institutionId)
        .order('name'),
      supabase
        .from('departments')
        .select('id, institution_id, faculty_id, name, code, status, created_at, updated_at')
        .eq('institution_id', institutionId)
        .order('name'),
      supabase
        .from('programmes')
        .select(
          'id, institution_id, faculty_id, department_id, name, code, award_type, duration_years, status, created_at, updated_at'
        )
        .eq('institution_id', institutionId)
        .order('name'),
      supabase
        .from('levels')
        .select('id, institution_id, programme_id, name, ordinal, created_at, updated_at')
        .eq('institution_id', institutionId)
        .order('ordinal'),
      supabase
        .from('academic_sessions')
        .select('id, institution_id, name, starts_on, ends_on, status, created_at, updated_at')
        .eq('institution_id', institutionId)
        .order('starts_on', { ascending: false }),
      supabase
        .from('semesters')
        .select(
          'id, institution_id, academic_session_id, name, ordinal, starts_on, ends_on, status, created_at, updated_at'
        )
        .eq('institution_id', institutionId)
        .order('starts_on', { ascending: false }),
    ]);

  const error =
    institution.error ??
    faculties.error ??
    departments.error ??
    programmes.error ??
    levels.error ??
    sessions.error ??
    semesters.error;
  if (error) throw error;

  return {
    institution: institution.data,
    faculties: faculties.data ?? [],
    departments: departments.data ?? [],
    programmes: programmes.data ?? [],
    levels: levels.data ?? [],
    sessions: sessions.data ?? [],
    semesters: semesters.data ?? [],
  };
}

export async function createFaculty(input: TablesInsert<'faculties'>) {
  const { data, error } = await supabase.from('faculties').insert(input).select().single();
  if (error) throw error;
  return data;
}

export async function createDepartment(input: TablesInsert<'departments'>) {
  const { data, error } = await supabase.from('departments').insert(input).select().single();
  if (error) throw error;
  return data;
}

export async function createProgramme(input: TablesInsert<'programmes'>) {
  const { data, error } = await supabase.from('programmes').insert(input).select().single();
  if (error) throw error;
  return data;
}

export async function createLevel(input: TablesInsert<'levels'>) {
  const { data, error } = await supabase.from('levels').insert(input).select().single();
  if (error) throw error;
  return data;
}

export async function createAcademicSession(input: TablesInsert<'academic_sessions'>) {
  const { data, error } = await supabase
    .from('academic_sessions')
    .insert(input)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function createSemester(input: TablesInsert<'semesters'>) {
  const { data, error } = await supabase.from('semesters').insert(input).select().single();
  if (error) throw error;
  return data;
}

export async function updateAffiliationHierarchy(
  affiliationId: string,
  updates: Pick<
    TablesUpdate<'profile_affiliations'>,
    | 'faculty_id'
    | 'department_id'
    | 'programme_id'
    | 'level_id'
    | 'academic_session_id'
    | 'semester_id'
  >
) {
  const { data, error } = await supabase
    .from('profile_affiliations')
    .update(updates)
    .eq('id', affiliationId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function grantScopedAdminRole(input: {
  userId: string;
  role: 'institution_admin' | 'faculty_admin' | 'department_admin';
  institutionId: string;
  facultyId?: string;
  departmentId?: string;
}) {
  const { data, error } = await supabase.rpc('grant_scoped_admin_role', {
    p_user_id: input.userId,
    p_role: input.role,
    p_institution_id: input.institutionId,
    p_faculty_id: input.facultyId || undefined,
    p_department_id: input.departmentId || undefined,
  });
  if (error) throw error;
  return data as string;
}
