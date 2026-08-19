import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchAuditLogs } from '@/services/admin';
import { AdminPermissionGate } from '@/components/admin/AdminPermissionGate';
import { Card } from '@/components/ui/Card';
import { FontSize, Spacing } from '@/constants/theme';

export default function AdminAuditScreen() {
  const { colors } = useTheme();

  const { data: logs = [], refetch, isRefetching } = useQuery({
    queryKey: ['admin-audit'],
    queryFn: () => fetchAuditLogs(),
  });

  return (
    <AdminPermissionGate permission="audit">
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}>
      {logs.length === 0 ? (
        <Card>
          <Text style={[styles.empty, { color: colors.textSecondary }]}>No admin actions logged yet.</Text>
        </Card>
      ) : (
        logs.map((log) => (
          <Card key={log.id} style={styles.item}>
            <Text style={[styles.action, { color: colors.text }]}>{log.action.replace(/_/g, ' ')}</Text>
            <Text style={[styles.meta, { color: colors.textSecondary }]}>
              {log.target_type ?? 'system'}
              {log.target_id ? ` · ${log.target_id.slice(0, 8)}…` : ''}
            </Text>
            <Text style={[styles.time, { color: colors.textMuted }]}>{new Date(log.created_at).toLocaleString()}</Text>
          </Card>
        ))
      )}
    </ScrollView>
    </AdminPermissionGate>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.sm, paddingBottom: Spacing.xl },
  empty: { fontSize: FontSize.sm, textAlign: 'center' },
  item: { gap: 4 },
  action: { fontSize: FontSize.md, fontWeight: '700', textTransform: 'capitalize' },
  meta: { fontSize: FontSize.sm },
  time: { fontSize: FontSize.xs },
});
