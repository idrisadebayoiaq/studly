import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useAdmin } from '@/hooks/useAdmin';
import { fetchAdminStats } from '@/services/admin';
import { Card } from '@/components/ui/Card';
import { Radius, Spacing, type ScaledFontSize, type ThemeColors } from '@/constants/theme';
import type { AdminPermission } from '@/types/admin';

const ALL_LINKS: {
  href: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  desc: string;
  permission: AdminPermission | 'team';
}[] = [
  { href: '/admin/team', icon: 'people-circle-outline', label: 'Admin Team', desc: 'Add admins & set permissions', permission: 'team' },
  { href: '/admin/institutions', icon: 'school-outline', label: 'Institution Requests', desc: 'Verify institutions and initial admins', permission: 'team' },
  { href: '/admin/announcements', icon: 'megaphone-outline', label: 'Announcements', desc: 'Ask users for feedback', permission: 'announcements' },
  { href: '/admin/moderation', icon: 'flag-outline', label: 'Moderation Queue', desc: 'Review flagged content', permission: 'moderation' },
  { href: '/admin/reports', icon: 'alert-circle-outline', label: 'User Reports', desc: 'Remove content & ban accounts', permission: 'reports' },
  { href: '/admin/appeals', icon: 'hand-left-outline', label: 'Account Appeals', desc: 'Review ban appeals', permission: 'appeals' },
  { href: '/admin/users', icon: 'people-outline', label: 'User Management', desc: 'Suspend or restore accounts', permission: 'users' },
  { href: '/admin/audit', icon: 'document-text-outline', label: 'Audit Logs', desc: 'Track admin actions', permission: 'audit' },
];

export default function AdminDashboardScreen() {
  const { user } = useAuth();
  const { colors, fontSize: fs } = useTheme();
  const { role, can, canAccessTeam } = useAdmin();
  const router = useRouter();

  const links = ALL_LINKS.filter((link) =>
    link.permission === 'team' ? canAccessTeam() : can(link.permission)
  );

  const { data: stats, refetch, isRefetching } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: fetchAdminStats,
  });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}>
      <Card style={styles.hero}>
        <View style={[styles.badge, { backgroundColor: colors.primaryMuted }]}>
          <Ionicons name="shield-checkmark" size={28} color={colors.primary} />
        </View>
        <Text style={[styles.heroTitle, { color: colors.text, fontSize: fs.xl }]}>Studly Admin</Text>
        <Text style={[styles.heroSub, { color: colors.textSecondary, fontSize: fs.sm }]}>
          Signed in as {user?.email} · {role?.replace('_', ' ')}
        </Text>
      </Card>

      <View style={styles.statsRow}>
        <StatCard label="Pending review" value={stats?.pendingModeration ?? 0} colors={colors} accent={colors.warning} fs={fs} />
        <StatCard label="Open reports" value={stats?.openReports ?? 0} colors={colors} accent={colors.error} fs={fs} />
      </View>
      <View style={styles.statsRow}>
        <StatCard label="Pending appeals" value={stats?.pendingAppeals ?? 0} colors={colors} accent={colors.warning} fs={fs} />
        <StatCard label="Active polls" value={stats?.activeAnnouncements ?? 0} colors={colors} accent={colors.primary} fs={fs} />
      </View>
      <View style={styles.statsRow}>
        <StatCard label="Total users" value={stats?.totalUsers ?? 0} colors={colors} accent={colors.primary} fs={fs} />
        <StatCard label="Actions (7d)" value={stats?.recentAuditLogs ?? 0} colors={colors} accent={colors.primary} fs={fs} />
      </View>

      <Text style={[styles.sectionTitle, { color: colors.textMuted, fontSize: fs.xs }]}>Tools</Text>
      {links.map((link) => (
        <Pressable key={link.href} onPress={() => router.push(link.href as never)}>
          <Card style={styles.linkCard}>
            <View style={[styles.linkIcon, { backgroundColor: colors.primaryMuted }]}>
              <Ionicons name={link.icon} size={22} color={colors.primary} />
            </View>
            <View style={styles.linkBody}>
              <Text style={[styles.linkLabel, { color: colors.text, fontSize: fs.md }]}>{link.label}</Text>
              <Text style={[styles.linkDesc, { color: colors.textSecondary, fontSize: fs.sm }]}>{link.desc}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
          </Card>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function StatCard({
  label,
  value,
  colors,
  accent,
  fs,
}: {
  label: string;
  value: number;
  colors: ThemeColors;
  accent: string;
  fs: ScaledFontSize;
}) {
  return (
    <Card style={styles.statCard}>
      <Text style={[styles.statValue, { color: accent, fontSize: fs.xxl }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.textSecondary, fontSize: fs.xs }]}>{label}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  hero: { alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.lg },
  badge: { width: 56, height: 56, borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { fontWeight: '800' },
  heroSub: { textAlign: 'center' },
  statsRow: { flexDirection: 'row', gap: Spacing.sm },
  statCard: { flex: 1, alignItems: 'center', paddingVertical: Spacing.md },
  statValue: { fontWeight: '800' },
  statLabel: { marginTop: 4, textAlign: 'center' },
  sectionTitle: {
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: Spacing.sm,
  },
  linkCard: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  linkIcon: { width: 44, height: 44, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  linkBody: { flex: 1, gap: 2 },
  linkLabel: { fontWeight: '700' },
  linkDesc: {},
});
