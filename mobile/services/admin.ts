import { supabase } from '@/lib/supabase';
import type { AdminProfile, AdminReport, AdminRole, AdminStats, AdminUser, AuditLogEntry } from '@/types/admin';
import { fetchModerationQueue, logAdminAction, resolveModerationItem } from '@/services/moderation';

export { fetchModerationQueue, resolveModerationItem, logAdminAction };

export async function fetchAdminRecord(userId: string): Promise<AdminUser | null> {
  const { data, error } = await supabase
    .from('admin_users')
    .select('id, user_id, role, permissions, created_at')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data as AdminUser | null;
}

export async function isAdminUser(userId: string): Promise<boolean> {
  const record = await fetchAdminRecord(userId);
  return !!record;
}

export async function getAdminRole(userId: string): Promise<AdminRole | null> {
  const record = await fetchAdminRecord(userId);
  return record?.role ?? null;
}

export async function fetchAdminStats(): Promise<AdminStats> {
  const [moderation, users, reports, audit, appeals, announcements] = await Promise.all([
    supabase.from('moderation_queue').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase
      .from('audit_logs')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()),
    supabase.from('account_appeals').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('admin_announcements').select('id', { count: 'exact', head: true }).eq('status', 'active'),
  ]);

  if (moderation.error) throw moderation.error;
  if (users.error) throw users.error;
  if (reports.error) throw reports.error;
  if (audit.error) throw audit.error;
  if (appeals.error) throw appeals.error;
  if (announcements.error) throw announcements.error;

  return {
    pendingModeration: moderation.count ?? 0,
    totalUsers: users.count ?? 0,
    openReports: reports.count ?? 0,
    recentAuditLogs: audit.count ?? 0,
    pendingAppeals: appeals.count ?? 0,
    activeAnnouncements: announcements.count ?? 0,
  };
}

export async function fetchAdminUsers(search = '', limit = 50): Promise<AdminProfile[]> {
  let query = supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url, account_status, ban_reason, banned_until, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (search.trim()) {
    query = query.or(`display_name.ilike.%${search.trim()}%,username.ilike.%${search.trim()}%`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as AdminProfile[];
}

export async function updateUserAccountStatus(
  adminId: string,
  userId: string,
  status: AdminProfile['account_status'],
  banReason?: string,
  bannedUntil?: string | null
) {
  const { error } = await supabase
    .from('profiles')
    .update({
      account_status: status,
      ban_reason: status === 'active' ? null : banReason ?? null,
      banned_until: status === 'active' ? null : bannedUntil ?? null,
    })
    .eq('id', userId);
  if (error) throw error;
  await logAdminAction(adminId, `set_account_${status}`, 'profile', userId);
}

export async function fetchAdminReports(limit = 50): Promise<AdminReport[]> {
  const { data, error } = await supabase
    .from('reports')
    .select(
      'id, reporter_id, reported_user_id, reported_post_id, reported_comment_id, reported_message_id, reported_academic_discussion_id, reported_media_asset_id, reason, details, status, created_at'
    )
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as AdminReport[];
}

export async function updateReportStatus(adminId: string, reportId: string, status: string) {
  const { error } = await supabase.from('reports').update({ status }).eq('id', reportId);
  if (error) throw error;
  await logAdminAction(adminId, `report_${status}`, 'report', reportId);
}

export async function fetchAuditLogs(limit = 100): Promise<AuditLogEntry[]> {
  const { data, error } = await supabase
    .from('audit_logs')
    .select('id, admin_id, action, target_type, target_id, metadata, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as AuditLogEntry[];
}

export async function resolveModerationWithAudit(
  adminId: string,
  itemId: string,
  notes: string,
  dismiss = false
) {
  await resolveModerationItem(itemId, notes, dismiss);
  await logAdminAction(
    adminId,
    dismiss ? 'moderation_dismissed' : 'moderation_resolved',
    'moderation_queue',
    itemId
  );
}
