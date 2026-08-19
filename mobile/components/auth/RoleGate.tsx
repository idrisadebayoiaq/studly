import type { ReactNode } from 'react';
import { useRoles } from '@/contexts/RoleContext';
import type { AcademicRole } from '@/services/roles';

export function RoleGate({
  allow,
  children,
  fallback = null,
  requireActive = false,
}: {
  allow: AcademicRole[];
  children: ReactNode;
  fallback?: ReactNode;
  requireActive?: boolean;
}) {
  const { activeRole, hasRole } = useRoles();
  const allowed = requireActive
    ? Boolean(activeRole && allow.includes(activeRole.role as AcademicRole))
    : allow.some(hasRole);

  return allowed ? children : fallback;
}
