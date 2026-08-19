import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
  fetchMyAcademicAccess,
  type AcademicAffiliation,
  type AcademicRole,
  type AcademicRoleAssignment,
} from '@/services/roles';

type RoleContextValue = {
  roles: AcademicRoleAssignment[];
  affiliations: AcademicAffiliation[];
  activeRole: AcademicRoleAssignment | null;
  loading: boolean;
  error: Error | null;
  switchRole: (assignmentId: string) => Promise<void>;
  refresh: () => Promise<void>;
  hasRole: (role: AcademicRole) => boolean;
};

const RoleContext = createContext<RoleContextValue | null>(null);

function isUsableRole(role: AcademicRoleAssignment) {
  return (
    role.status === 'active' &&
    (!role.expires_at || new Date(role.expires_at).getTime() > Date.now())
  );
}

export function RoleProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const storageKey = user ? `@studly_active_role:${user.id}` : null;

  const query = useQuery({
    queryKey: ['academic-access', user?.id],
    queryFn: () => fetchMyAcademicAccess(user!.id),
    enabled: Boolean(user),
  });

  const roles = useMemo(
    () => (query.data?.roles ?? []).filter(isUsableRole),
    [query.data?.roles]
  );
  const affiliations = query.data?.affiliations ?? [];

  useEffect(() => {
    if (!storageKey) {
      setSelectedId(null);
      return;
    }
    AsyncStorage.getItem(storageKey).then(setSelectedId);
  }, [storageKey]);

  const activeRole = useMemo(() => {
    const selected = roles.find((role) => role.id === selectedId);
    return selected ?? roles[0] ?? null;
  }, [roles, selectedId]);

  useEffect(() => {
    if (!storageKey || !activeRole || selectedId === activeRole.id) return;
    setSelectedId(activeRole.id);
    AsyncStorage.setItem(storageKey, activeRole.id).catch(() => {});
  }, [activeRole, selectedId, storageKey]);

  const switchRole = useCallback(
    async (assignmentId: string) => {
      const assignment = roles.find((role) => role.id === assignmentId);
      if (!assignment || !storageKey) {
        throw new Error('That role is not active for this account.');
      }
      setSelectedId(assignment.id);
      await AsyncStorage.setItem(storageKey, assignment.id);
    },
    [roles, storageKey]
  );

  const refresh = useCallback(async () => {
    await query.refetch();
  }, [query]);

  const value = useMemo<RoleContextValue>(
    () => ({
      roles,
      affiliations,
      activeRole,
      loading: query.isLoading,
      error: query.error instanceof Error ? query.error : null,
      switchRole,
      refresh,
      hasRole: (role) => roles.some((assignment) => assignment.role === role),
    }),
    [
      roles,
      affiliations,
      activeRole,
      query.isLoading,
      query.error,
      switchRole,
      refresh,
    ]
  );

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useRoles() {
  const value = useContext(RoleContext);
  if (!value) throw new Error('useRoles must be used within RoleProvider');
  return value;
}

export function useOptionalRoles() {
  return useContext(RoleContext);
}
