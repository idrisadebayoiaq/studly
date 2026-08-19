import { supabase } from '@/lib/supabase';
import type { Tables } from '@/types/database';

export type AcademicRole =
  | 'student'
  | 'lecturer'
  | 'course_representative'
  | 'department_admin'
  | 'faculty_admin'
  | 'institution_admin'
  | 'studly_super_admin';

export type AffiliationType = 'student' | 'lecturer' | 'staff';
export type AffiliationStatus = 'pending' | 'verified' | 'rejected' | 'suspended' | 'ended';

export type AcademicRoleAssignment = Tables<'role_assignments'> & {
  institutions: Pick<Tables<'institutions'>, 'id' | 'name' | 'status'> | null;
};

export type AcademicAffiliation = Tables<'profile_affiliations'> & {
  institutions: Pick<Tables<'institutions'>, 'id' | 'name' | 'status'> | null;
};

export async function fetchMyAcademicAccess(userId: string) {
  const [rolesResult, affiliationsResult] = await Promise.all([
    supabase
      .from('role_assignments')
      .select('*, institutions(id, name, status)')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('profile_affiliations')
      .select('*, institutions(id, name, status)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
  ]);

  if (rolesResult.error) throw rolesResult.error;
  if (affiliationsResult.error) throw affiliationsResult.error;

  return {
    roles: (rolesResult.data ?? []) as AcademicRoleAssignment[],
    affiliations: (affiliationsResult.data ?? []) as AcademicAffiliation[],
  };
}

export async function fetchActiveInstitutions() {
  const { data, error } = await supabase
    .from('institutions')
    .select('id, name, country_code, city, status')
    .eq('status', 'active')
    .order('name');
  if (error) throw error;
  return data ?? [];
}

export async function requestAcademicAffiliation(input: {
  institutionId: string;
  affiliationType: AffiliationType;
  institutionIdentifier?: string;
}) {
  const { data, error } = await supabase.rpc('request_affiliation', {
    p_institution_id: input.institutionId,
    p_affiliation_type: input.affiliationType,
    p_institution_identifier: input.institutionIdentifier?.trim() || undefined,
  });
  if (error) throw error;
  return data as string;
}

export async function reviewAcademicAffiliation(input: {
  affiliationId: string;
  decision: Exclude<AffiliationStatus, 'pending'>;
  reviewNotes?: string;
}) {
  const { data, error } = await supabase.rpc('review_affiliation', {
    p_affiliation_id: input.affiliationId,
    p_decision: input.decision,
    p_review_notes: input.reviewNotes?.trim() || undefined,
  });
  if (error) throw error;
  return data;
}
