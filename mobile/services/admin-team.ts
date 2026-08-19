import { supabase } from '@/lib/supabase';
import { logAdminAction } from '@/services/moderation';
import type { AdminPermission, AdminPermissions, AdminRole, AdminTeamMember } from '@/types/admin';

export async function fetchAdminTeam(): Promise<AdminTeamMember[]> {
  const { data, error } = await supabase
    .from('admin_users')
    .select('*, profiles (display_name, username, avatar_url)')
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as unknown as AdminTeamMember[];
}

export async function addAdminByEmail(
  superAdminId: string,
  email: string,
  role: AdminRole,
  permissions: AdminPermissions
) {
  const { data, error } = await supabase.rpc('add_studly_admin', {
    p_email: email.trim(),
    p_role: role === 'super_admin' ? 'moderator' : role,
    p_permissions: permissions,
  });
  if (error) throw error;
  await logAdminAction(superAdminId, 'admin_added', 'admin_user', data as string);
  return data as string;
}

export async function updateAdminPermissions(
  superAdminId: string,
  adminRowId: string,
  permissions: AdminPermissions,
  role?: AdminRole
) {
  const updates: { permissions: AdminPermissions; role?: AdminRole } = { permissions };
  if (role && role !== 'super_admin') updates.role = role;

  const { error } = await supabase.from('admin_users').update(updates).eq('id', adminRowId);
  if (error) throw error;
  await logAdminAction(superAdminId, 'admin_permissions_updated', 'admin_user', adminRowId);
}

export async function removeAdmin(superAdminId: string, adminRowId: string, userId: string) {
  const { error } = await supabase.from('admin_users').delete().eq('id', adminRowId);
  if (error) throw error;
  await logAdminAction(superAdminId, 'admin_removed', 'admin_user', userId);
}

export function hasPermission(
  role: AdminRole | null,
  permissions: AdminPermissions | undefined,
  perm: AdminPermission
): boolean {
  if (role === 'super_admin') return true;
  if (!role) return false;
  return permissions?.[perm] === true;
}

export function canAccessTeam(role: AdminRole | null): boolean {
  return role === 'super_admin';
}
