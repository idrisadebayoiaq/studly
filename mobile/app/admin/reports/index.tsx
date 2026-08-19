import { Pressable, RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchAdminReports } from '@/services/admin';
import { AdminPermissionGate } from '@/components/admin/AdminPermissionGate';
import { Card } from '@/components/ui/Card';
import { FontSize, Spacing } from '@/constants/theme';

export default function AdminReportsListScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  const { data: reports = [], refetch, isRefetching } = useQuery({
    queryKey: ['admin-reports'],
    queryFn: () => fetchAdminReports(),
  });

  return (
    <AdminPermissionGate permission="reports">
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}>
      {reports.length === 0 ? (
        <Card>
          <Text style={[styles.empty, { color: colors.textSecondary }]}>No reports yet.</Text>
        </Card>
      ) : (
        reports.map((report) => (
          <Pressable key={report.id} onPress={() => router.push(`/admin/reports/${report.id}` as never)}>
            <Card style={styles.item}>
              <Text style={[styles.reason, { color: colors.text }]}>{report.reason}</Text>
              {report.details ? (
                <Text style={[styles.details, { color: colors.textSecondary }]} numberOfLines={2}>
                  {report.details}
                </Text>
              ) : null}
              <Text style={[styles.meta, { color: colors.textMuted }]}>
                {report.status} · {new Date(report.created_at).toLocaleString()}
              </Text>
              <Text style={[styles.tap, { color: colors.primary }]}>Tap to review & take action →</Text>
            </Card>
          </Pressable>
        ))
      )}
    </ScrollView>
    </AdminPermissionGate>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  empty: { fontSize: FontSize.sm, textAlign: 'center' },
  item: { gap: Spacing.sm },
  reason: { fontSize: FontSize.md, fontWeight: '700' },
  details: { fontSize: FontSize.sm, lineHeight: 20 },
  meta: { fontSize: FontSize.xs },
  tap: { fontSize: FontSize.xs, fontWeight: '600', marginTop: 4 },
});
