import { supabase } from '@/lib/supabase';
import type { Community, CommunityUpdate } from '@/types/database';



export async function fetchCommunities() {
  const { data, error } = await supabase
    .from('communities')
    .select('*, schools(*)')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data as Community[];
}

export async function fetchMyCommunities(userId: string) {
  const { data, error } = await supabase
    .from('communities')
    .select('*, schools(*)')
    .eq('owner_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data as Community[];
}

export async function fetchCommunity(id: string) {
  const { data, error } = await supabase
    .from('communities')
    .select('*, schools(*)')
    .eq('id', id)
    .single();

  if (error) throw error;
  return data as Community;
}

export async function createCommunity(
  ownerId: string,
  payload: CommunityUpdate & { name: string; slug: string }
) {
  const { data, error } = await supabase
    .from('communities')
    .insert({ ...payload, owner_id: ownerId })
    .select('*, schools(*)')
    .single();

  if (error) throw error;

  await supabase.from('community_members').insert({
    community_id: data.id,
    user_id: ownerId,
    role: 'owner',
  });

  return data as Community;
}

export async function updateCommunity(id: string, updates: CommunityUpdate) {
  const { data, error } = await supabase
    .from('communities')
    .update(updates)
    .eq('id', id)
    .select('*, schools(*)')
    .single();

  if (error) throw error;
  return data as Community;
}

export async function joinCommunity(communityId: string, userId: string, userSchoolId?: string | null) {
  const { data: community, error: fetchError } = await supabase
    .from('communities')
    .select('join_policy, school_id, member_count')
    .eq('id', communityId)
    .single();
  if (fetchError) throw fetchError;

  if (community.join_policy === 'school_only' && community.school_id && community.school_id !== userSchoolId) {
    throw new Error('This community is only open to students from the same school');
  }

  if (community.join_policy === 'approval') {
    const { error } = await supabase.from('community_join_requests').insert({
      community_id: communityId,
      user_id: userId,
    });
    if (error) throw error;
    return 'pending' as const;
  }

  const { error } = await supabase.from('community_members').insert({
    community_id: communityId,
    user_id: userId,
    role: 'member',
  });
  if (error) throw error;

  await supabase
    .from('communities')
    .update({ member_count: (community.member_count ?? 0) + 1 })
    .eq('id', communityId);

  return 'joined' as const;
}

export async function approveJoinRequest(requestId: string, communityId: string) {
  const { data: request, error } = await supabase
    .from('community_join_requests')
    .update({ status: 'approved' })
    .eq('id', requestId)
    .select()
    .single();
  if (error) throw error;

  await supabase.from('community_members').insert({
    community_id: communityId,
    user_id: request.user_id,
    role: 'member',
  });

  const { data: community } = await supabase
    .from('communities')
    .select('member_count')
    .eq('id', communityId)
    .single();

  if (community) {
    await supabase
      .from('communities')
      .update({ member_count: (community.member_count ?? 0) + 1 })
      .eq('id', communityId);
  }
}

export async function rejectJoinRequest(requestId: string) {
  const { error } = await supabase
    .from('community_join_requests')
    .update({ status: 'rejected' })
    .eq('id', requestId);
  if (error) throw error;
}

export async function fetchPendingJoinRequests(communityId: string) {
  const { data, error } = await supabase
    .from('community_join_requests')
    .select('*, profiles (*)')
    .eq('community_id', communityId)
    .eq('status', 'pending');
  if (error) throw error;
  return data ?? [];
}

export async function fetchCommunityPosts(communityId: string, userId: string) {
  const { data, error } = await supabase
    .from('posts')
    .select('*, post_media (*), communities (*)')
    .eq('community_id', communityId)
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) throw error;
  return data ?? [];
}

export async function discoverCommunities(filters?: { schoolId?: string; query?: string }) {
  let query = supabase.from('communities').select('*, schools(*)').eq('visibility', 'public');

  if (filters?.schoolId) {
    query = query.or(`school_id.eq.${filters.schoolId},school_id.is.null`);
  }
  if (filters?.query) {
    query = query.or(`name.ilike.%${filters.query}%,description.ilike.%${filters.query}%`);
  }

  const { data, error } = await query.order('member_count', { ascending: false }).limit(40);
  if (error) throw error;
  return data as Community[];
}

export async function isCommunityMember(communityId: string, userId: string) {
  const { data, error } = await supabase
    .from('community_members')
    .select('id')
    .eq('community_id', communityId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return !!data;
}
