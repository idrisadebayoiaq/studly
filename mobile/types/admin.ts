export type AdminRole = 'super_admin' | 'admin' | 'moderator';

export type AdminPermission =
  | 'announcements'
  | 'moderation'
  | 'reports'
  | 'users'
  | 'appeals'
  | 'audit';

export type AdminPermissions = Partial<Record<AdminPermission, boolean>>;

export const ADMIN_PERMISSION_LABELS: Record<AdminPermission, string> = {
  announcements: 'Announcements & feedback polls',
  moderation: 'Moderation queue',
  reports: 'Reports & content removal',
  users: 'User management & bans',
  appeals: 'Account appeals',
  audit: 'Audit logs',
};

export const ALL_ADMIN_PERMISSIONS: AdminPermission[] = [
  'announcements',
  'moderation',
  'reports',
  'users',
  'appeals',
  'audit',
];

export type AdminUser = {
  id: string;
  user_id: string;
  role: AdminRole;
  permissions: AdminPermissions;
  created_at: string;
};

export type AdminTeamMember = AdminUser & {
  profiles?: {
    display_name: string | null;
    username: string | null;
    avatar_url: string | null;
  } | null;
  email?: string | null;
};

export type AdminProfile = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  account_status: 'active' | 'suspended' | 'restricted';
  ban_reason: string | null;
  banned_until: string | null;
  created_at: string;
};

export type AdminReport = {
  id: string;
  reporter_id: string | null;
  reported_user_id: string | null;
  reported_post_id: string | null;
  reported_comment_id: string | null;
  reported_message_id: string | null;
  reason: string;
  details: string | null;
  status: string;
  created_at: string;
};

export type AdminStats = {
  pendingModeration: number;
  totalUsers: number;
  openReports: number;
  recentAuditLogs: number;
  pendingAppeals: number;
  activeAnnouncements: number;
};

export type AuditLogEntry = {
  id: string;
  admin_id: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
};

export const ADMIN_ROUTE_PERMISSIONS: Record<string, AdminPermission | 'team'> = {
  '/admin/announcements': 'announcements',
  '/admin/moderation': 'moderation',
  '/admin/reports': 'reports',
  '/admin/users': 'users',
  '/admin/appeals': 'appeals',
  '/admin/audit': 'audit',
  '/admin/team': 'team',
};
