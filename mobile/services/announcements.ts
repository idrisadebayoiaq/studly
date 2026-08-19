import { supabase } from '@/lib/supabase';
import { logAdminAction } from '@/services/moderation';
import type {
  AccountAppeal,
  AdminAnnouncement,
  AnnouncementCategory,
  AnnouncementReply,
  AnnouncementStatus,
} from '@/types/announcements';

export async function fetchActiveAnnouncements() {
  const { data, error } = await supabase
    .from('admin_announcements')
    .select('id, created_by, title, body, category, status, allow_replies, created_at, updated_at, closed_at')
    .eq('status', 'active')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as AdminAnnouncement[];
}

export async function fetchAllAnnouncements() {
  const { data, error } = await supabase
    .from('admin_announcements')
    .select('id, created_by, title, body, category, status, allow_replies, created_at, updated_at, closed_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as AdminAnnouncement[];
}

export async function fetchAnnouncement(id: string) {
  const { data, error } = await supabase
    .from('admin_announcements')
    .select('id, created_by, title, body, category, status, allow_replies, created_at, updated_at, closed_at')
    .eq('id', id)
    .single();
  if (error) throw error;
  return data as AdminAnnouncement;
}

export async function fetchAnnouncementReplies(announcementId: string) {
  const { data, error } = await supabase
    .from('announcement_replies')
    .select('*, profiles (display_name, username, avatar_url)')
    .eq('announcement_id', announcementId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as unknown as AnnouncementReply[];
}

export async function createAnnouncement(
  adminId: string,
  input: {
    title: string;
    body: string;
    category: AnnouncementCategory;
    allow_replies: boolean;
    publish: boolean;
  }
) {
  const status: AnnouncementStatus = input.publish ? 'active' : 'draft';
  const { data, error } = await supabase
    .from('admin_announcements')
    .insert({
      created_by: adminId,
      title: input.title.trim(),
      body: input.body.trim(),
      category: input.category,
      allow_replies: input.allow_replies,
      status,
    })
    .select()
    .single();
  if (error) throw error;

  if (input.publish) {
    await broadcastAnnouncement(data as AdminAnnouncement);
  }

  await logAdminAction(adminId, 'announcement_created', 'announcement', data.id);
  return data as AdminAnnouncement;
}

export async function publishAnnouncement(adminId: string, id: string) {
  const { data, error } = await supabase
    .from('admin_announcements')
    .update({ status: 'active', updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  await broadcastAnnouncement(data as AdminAnnouncement);
  await logAdminAction(adminId, 'announcement_published', 'announcement', id);
  return data as AdminAnnouncement;
}

export async function closeAnnouncement(adminId: string, id: string) {
  const { error } = await supabase
    .from('admin_announcements')
    .update({ status: 'closed', closed_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
  await logAdminAction(adminId, 'announcement_closed', 'announcement', id);
}

async function broadcastAnnouncement(announcement: AdminAnnouncement) {
  const categoryLabel =
    announcement.category === 'feature_feedback'
      ? 'We want your feedback on a new feature'
      : announcement.category === 'app_problems'
        ? 'Tell us about problems you face'
        : 'Announcement from Studly team';

  await supabase.rpc('notify_all_users', {
    p_type: 'announcement',
    p_title: announcement.title,
    p_body: categoryLabel,
    p_data: { announcement_id: announcement.id, category: announcement.category },
  });
}

export async function postAnnouncementReply(announcementId: string, userId: string, content: string) {
  const { data, error } = await supabase
    .from('announcement_replies')
    .insert({ announcement_id: announcementId, user_id: userId, content: content.trim() })
    .select()
    .single();
  if (error) throw error;
  return data as AnnouncementReply;
}

export async function fetchAppeals(status?: AccountAppeal['status']) {
  let query = supabase
    .from('account_appeals')
    .select('*, profiles (display_name, username, account_status, ban_reason, banned_until)')
    .order('created_at', { ascending: false });
  if (status) query = query.eq('status', status);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as AccountAppeal[];
}

export async function submitAppeal(userId: string, reason: string) {
  const { data, error } = await supabase
    .from('account_appeals')
    .insert({ user_id: userId, reason: reason.trim() })
    .select()
    .single();
  if (error) throw error;
  return data as AccountAppeal;
}

export async function fetchMyAppeals(userId: string) {
  const { data, error } = await supabase
    .from('account_appeals')
    .select('id, user_id, reason, status, admin_notes, reviewed_by, reviewed_at, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as AccountAppeal[];
}

export async function reviewAppeal(
  adminId: string,
  appealId: string,
  approve: boolean,
  adminNotes?: string
) {
  const { data: appeal, error: fetchError } = await supabase
    .from('account_appeals')
    .select('id, user_id, reason, status, admin_notes, reviewed_by, reviewed_at, created_at')
    .eq('id', appealId)
    .single();
  if (fetchError) throw fetchError;

  const status = approve ? 'approved' : 'rejected';
  const { error } = await supabase
    .from('account_appeals')
    .update({
      status,
      admin_notes: adminNotes ?? null,
      reviewed_by: adminId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', appealId);
  if (error) throw error;

  if (approve) {
    await supabase
      .from('profiles')
      .update({ account_status: 'active', ban_reason: null, banned_until: null })
      .eq('id', appeal.user_id);
  }

  await logAdminAction(adminId, approve ? 'appeal_approved' : 'appeal_rejected', 'appeal', appealId);

  await supabase.from('notifications').insert({
    user_id: appeal.user_id,
    type: 'appeal',
    title: approve ? 'Appeal approved' : 'Appeal rejected',
    body: approve
      ? 'Your account has been restored. Welcome back to Studly!'
      : adminNotes ?? 'Your appeal was reviewed and could not be approved at this time.',
    data: { appeal_id: appealId },
  });
}
