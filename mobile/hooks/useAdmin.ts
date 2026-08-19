import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { fetchAdminRecord } from '@/services/admin';
import { canAccessTeam, hasPermission } from '@/services/admin-team';
import type { AdminPermission, AdminPermissions, AdminRole } from '@/types/admin';

export function useAdmin() {
  const { user } = useAuth();

  const { data: adminRecord, isLoading, refetch } = useQuery({
    queryKey: ['admin', user?.id],
    queryFn: () => fetchAdminRecord(user!.id),
    enabled: !!user,
    staleTime: 60_000,
  });

  const role = (adminRecord?.role ?? null) as AdminRole | null;
  const permissions = (adminRecord?.permissions ?? {}) as AdminPermissions;
  const isSuperAdmin = role === 'super_admin';

  return {
    isAdmin: !!adminRecord,
    isSuperAdmin,
    role,
    permissions,
    can: (perm: AdminPermission) => hasPermission(role, permissions, perm),
    canAccessTeam: () => canAccessTeam(role),
    loading: isLoading,
    refresh: refetch,
  };
}
