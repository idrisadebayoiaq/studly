import { supabase } from '@/lib/supabase';
import type {
  AcademicDiscussion,
  AcademicSpace,
  AcademicSpaceMembership,
  CreateAcademicDiscussionInput,
} from '@/types/academic-community';

// Temporary until the Phase 13 tables and RPCs are included in generated database types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const academicCommunityDb = supabase as any;

export async function getMyAcademicSpaces() {
  const { data, error } = await academicCommunityDb.rpc('get_my_academic_spaces');
  if (error) throw error;
  return (data ?? []) as AcademicSpace[];
}

export async function getAcademicSpace(id: string) {
  const { data, error } = await academicCommunityDb
    .from('academic_spaces')
    .select(
      'id, name, description, scope_type, scope_id, course_offering_id, created_by, is_official, created_at, updated_at'
    )
    .eq('id', id)
    .single();
  if (error) throw error;
  return data as AcademicSpace;
}

export async function getAcademicDiscussions(academicSpaceId: string) {
  const { data, error } = await academicCommunityDb
    .from('academic_discussions')
    .select('*, author:profiles!academic_discussions_author_id_fkey(id, display_name, username, avatar_url)')
    .eq('academic_space_id', academicSpaceId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as AcademicDiscussion[];
}

export async function createAcademicDiscussion(input: CreateAcademicDiscussionInput) {
  const { data, error } = await academicCommunityDb.rpc('create_academic_discussion', {
    p_academic_space_id: input.academicSpaceId,
    p_title: input.title.trim(),
    p_body: input.body.trim(),
  });
  if (error) throw error;
  return data as AcademicDiscussion;
}

export async function joinAcademicSpace(academicSpaceId: string) {
  const { data, error } = await academicCommunityDb.rpc('join_academic_space', {
    p_academic_space_id: academicSpaceId,
  });
  if (error) throw error;
  return data as AcademicSpace;
}

export async function getMyMembership(academicSpaceId: string, userId: string) {
  const { data, error } = await academicCommunityDb
    .from('academic_space_memberships')
    .select('id, academic_space_id, user_id, role, joined_at')
    .eq('academic_space_id', academicSpaceId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data as AcademicSpaceMembership | null;
}

export async function reportAcademicDiscussion(discussionId: string, reason: string) {
  const { error } = await supabase.rpc('submit_content_report', {
    p_reason: reason,
    p_discussion_id: discussionId,
  });
  if (error) throw error;
}

export async function getOrCreateCourseConversation(courseOfferingId: string) {
  const { data, error } = await academicCommunityDb.rpc('get_or_create_course_conversation', {
    p_course_offering_id: courseOfferingId,
  });
  if (error) throw error;
  return data as string;
}

export async function getCourseAcademicSpaceId(courseOfferingId: string) {
  await getOrCreateCourseConversation(courseOfferingId);
  const { data, error } = await academicCommunityDb
    .from('academic_spaces')
    .select('id')
    .eq('course_offering_id', courseOfferingId)
    .eq('is_official', true)
    .single();
  if (error) throw error;
  return data.id as string;
}
