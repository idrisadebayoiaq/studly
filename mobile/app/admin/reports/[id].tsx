import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { updateReportStatus } from '@/services/admin';
import {
  adminBanUser,
  adminDeleteReportedContentFromReport,
  adminRemoveContent,
  adminRestoreUser,
  fetchReportWithContext,
} from '@/services/admin-moderation';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FontSize, Spacing } from '@/constants/theme';

export default function AdminReportDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data, refetch, isRefetching } = useQuery({
    queryKey: ['admin-report', id],
    queryFn: () => fetchReportWithContext(id!),
    enabled: !!id,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-reports'] });
    queryClient.invalidateQueries({ queryKey: ['admin-report', id] });
    queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
  };

  const removeContent = useMutation({
    mutationFn: () => adminDeleteReportedContentFromReport(user!.id, data!.report),
    onSuccess: () => {
      Alert.alert('Removed', 'Reported content has been removed.');
      invalidate();
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  const banUser = useMutation({
    mutationFn: (days?: number) =>
      adminBanUser(user!.id, data!.report.reported_user_id!, data!.report.reason, {
        temporaryDays: days,
      }),
    onSuccess: () => {
      Alert.alert('Done', 'User account action applied.');
      invalidate();
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  const resolve = useMutation({
    mutationFn: (status: string) => updateReportStatus(user!.id, id!, status),
    onSuccess: () => {
      invalidate();
      router.back();
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  if (!data) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <Text style={{ color: colors.textMuted }}>Loading report…</Text>
      </View>
    );
  }

  const { report, contentPreview, contentType, contentId, reportedUser } = data;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}>
      <Card style={styles.section}>
        <Text style={[styles.label, { color: colors.textMuted }]}>Reason</Text>
        <Text style={[styles.title, { color: colors.text }]}>{report.reason}</Text>
        {report.details ? <Text style={[styles.body, { color: colors.textSecondary }]}>{report.details}</Text> : null}
        <Text style={[styles.meta, { color: colors.textMuted }]}>
          Status: {report.status} · {new Date(report.created_at ?? Date.now()).toLocaleString()}
        </Text>
      </Card>

      {contentPreview ? (
        <Card style={styles.section}>
          <Text style={[styles.label, { color: colors.textMuted }]}>Reported content ({contentType})</Text>
          <Text style={[styles.body, { color: colors.text }]}>{contentPreview}</Text>
          {contentType && contentId ? (
            <Button
              title={`Remove ${contentType}`}
              variant="danger"
              onPress={() =>
                Alert.alert('Remove content', 'This cannot be undone.', [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Remove',
                    style: 'destructive',
                    onPress: () => adminRemoveContent(user!.id, contentType!, contentId!).then(invalidate),
                  },
                ])
              }
              style={{ marginTop: Spacing.sm }}
            />
          ) : null}
        </Card>
      ) : null}

      {reportedUser ? (
        <Card style={styles.section}>
          <Text style={[styles.label, { color: colors.textMuted }]}>Reported user</Text>
          <Text style={[styles.title, { color: colors.text }]}>
            {reportedUser.display_name ?? reportedUser.username ?? 'Unknown'}
          </Text>
          <Text style={[styles.meta, { color: colors.textMuted }]}>Status: {reportedUser.account_status}</Text>
          <View style={styles.actions}>
            <Button title="Temp ban (7d)" variant="outline" onPress={() => banUser.mutate(7)} style={styles.btn} />
            <Button title="Suspend" variant="danger" onPress={() => banUser.mutate(undefined)} style={styles.btn} />
          </View>
          {reportedUser.account_status !== 'active' ? (
            <Button
              title="Restore account"
              variant="secondary"
              onPress={() =>
                adminRestoreUser(user!.id, report.reported_user_id!).then(() => {
                  Alert.alert('Restored', 'Account is active again.');
                  invalidate();
                })
              }
              style={{ marginTop: Spacing.sm }}
            />
          ) : null}
        </Card>
      ) : null}

      <Card style={styles.section}>
        <Text style={[styles.label, { color: colors.textMuted }]}>Quick actions</Text>
        <Button
          title="Remove all reported content"
          variant="danger"
          onPress={() =>
            Alert.alert('Remove content', 'Remove all content linked to this report?', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Remove', style: 'destructive', onPress: () => removeContent.mutate() },
            ])
          }
          loading={removeContent.isPending}
          style={{ marginBottom: Spacing.sm }}
        />
        {report.status === 'pending' ? (
          <View style={styles.actions}>
            <Button title="Mark resolved" onPress={() => resolve.mutate('resolved')} style={styles.btn} />
            <Button title="Dismiss" variant="secondary" onPress={() => resolve.mutate('dismissed')} style={styles.btn} />
          </View>
        ) : null}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  section: { gap: Spacing.sm },
  label: { fontSize: FontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  title: { fontSize: FontSize.lg, fontWeight: '700' },
  body: { fontSize: FontSize.sm, lineHeight: 22 },
  meta: { fontSize: FontSize.xs },
  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
  btn: { flex: 1 },
});
