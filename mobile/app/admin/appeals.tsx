import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchAppeals, reviewAppeal } from '@/services/announcements';
import { AdminPermissionGate } from '@/components/admin/AdminPermissionGate';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FontSize, Spacing } from '@/constants/theme';

export default function AdminAppealsScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const queryClient = useQueryClient();

  const { data: appeals = [], refetch, isRefetching } = useQuery({
    queryKey: ['admin-appeals'],
    queryFn: () => fetchAppeals(),
  });

  const mutation = useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) => reviewAppeal(user!.id, id, approve),
    onSuccess: (_, { approve }) => {
      Alert.alert('Done', approve ? 'Account restored.' : 'Appeal rejected.');
      queryClient.invalidateQueries({ queryKey: ['admin-appeals'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  const pending = appeals.filter((a) => a.status === 'pending');
  const resolved = appeals.filter((a) => a.status !== 'pending');

  return (
    <AdminPermissionGate permission="appeals">
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}>
      <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Pending ({pending.length})</Text>
      {pending.length === 0 ? (
        <Card>
          <Text style={[styles.empty, { color: colors.textSecondary }]}>No pending appeals.</Text>
        </Card>
      ) : (
        pending.map((appeal) => (
          <Card key={appeal.id} style={styles.item}>
            <Text style={[styles.name, { color: colors.text }]}>
              {appeal.profiles?.display_name ?? appeal.profiles?.username ?? 'User'}
            </Text>
            <Text style={[styles.reason, { color: colors.textSecondary }]}>{appeal.reason}</Text>
            {appeal.profiles?.ban_reason ? (
              <Text style={[styles.meta, { color: colors.textMuted }]}>Ban reason: {appeal.profiles.ban_reason}</Text>
            ) : null}
            <View style={styles.actions}>
              <Button title="Approve & restore" onPress={() => mutation.mutate({ id: appeal.id, approve: true })} style={styles.btn} />
              <Button title="Reject" variant="danger" onPress={() => mutation.mutate({ id: appeal.id, approve: false })} style={styles.btn} />
            </View>
          </Card>
        ))
      )}

      {resolved.length > 0 ? (
        <>
          <Text style={[styles.sectionTitle, { color: colors.textMuted, marginTop: Spacing.md }]}>Resolved</Text>
          {resolved.map((appeal) => (
            <Card key={appeal.id} style={styles.item}>
              <Text style={[styles.name, { color: colors.text }]}>
                {appeal.profiles?.display_name ?? 'User'} · {appeal.status}
              </Text>
              <Text style={[styles.reason, { color: colors.textSecondary }]} numberOfLines={2}>
                {appeal.reason}
              </Text>
            </Card>
          ))}
        </>
      ) : null}
    </ScrollView>
    </AdminPermissionGate>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  sectionTitle: { fontSize: FontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  empty: { fontSize: FontSize.sm, textAlign: 'center' },
  item: { gap: Spacing.sm },
  name: { fontSize: FontSize.md, fontWeight: '700' },
  reason: { fontSize: FontSize.sm, lineHeight: 22 },
  meta: { fontSize: FontSize.xs },
  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
  btn: { flex: 1 },
});
