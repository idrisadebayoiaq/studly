import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchModerationQueue, resolveModerationWithAudit } from '@/services/admin';
import { adminRemoveContent, fetchModerationItemContext } from '@/services/admin-moderation';
import { reviewMediaAsset } from '@/services/moderation';
import { AdminPermissionGate } from '@/components/admin/AdminPermissionGate';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FontSize, Spacing } from '@/constants/theme';
import type { ModerationItem } from '@/services/moderation';

function ModerationCard({
  item,
  userId,
  onDone,
}: {
  item: ModerationItem;
  userId: string;
  onDone: () => void;
}) {
  const { colors } = useTheme();
  const { data: context } = useQuery({
    queryKey: ['mod-context', item.id],
    queryFn: () => fetchModerationItemContext(item),
  });

  const remove = async () => {
    if (!context?.contentType || !item.content_id) return;
    await adminRemoveContent(userId, context.contentType, item.content_id);
    await resolveModerationWithAudit(userId, item.id, 'Content removed', false);
    onDone();
  };

  const reviewMedia = async (action: 'approve' | 'reject' | 'quarantine') => {
    if (!item.content_id) return;
    await reviewMediaAsset(item.content_id, action, item.reason);
    onDone();
  };

  return (
    <Card style={styles.item}>
      <View style={[styles.pill, { backgroundColor: colors.primaryMuted }]}>
        <Text style={[styles.pillText, { color: colors.primary }]}>{item.content_type}</Text>
      </View>
      <Text style={[styles.reason, { color: colors.text }]}>{item.reason}</Text>
      {context?.preview ? (
        <Text style={[styles.preview, { color: colors.textSecondary }]} numberOfLines={3}>
          {context.preview}
        </Text>
      ) : null}
      <Text style={[styles.meta, { color: colors.textMuted }]}>{new Date(item.created_at).toLocaleString()}</Text>
      <View style={styles.actions}>
        {item.content_type === 'media' && item.content_id ? (
          <>
            <Button title="Approve file" onPress={() => reviewMedia('approve')} style={styles.btn} />
            <Button
              title="Keep quarantined"
              variant="danger"
              onPress={() =>
                Alert.alert('Quarantine', 'Keep this file blocked from shared delivery?', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Quarantine', style: 'destructive', onPress: () => reviewMedia('quarantine') },
                ])
              }
              style={styles.btn}
            />
          </>
        ) : context?.contentType && item.content_id ? (
          <Button
            title="Remove content"
            variant="danger"
            onPress={() =>
              Alert.alert('Remove', 'Delete this content permanently?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Remove', style: 'destructive', onPress: remove },
              ])
            }
            style={styles.btn}
          />
        ) : null}
        <Button
          title="Dismiss"
          variant="secondary"
          onPress={() => resolveModerationWithAudit(userId, item.id, 'Dismissed', true).then(onDone)}
          style={styles.btn}
        />
      </View>
    </Card>
  );
}

export default function AdminModerationScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const queryClient = useQueryClient();

  const { data: items = [], refetch, isRefetching, isLoading } = useQuery({
    queryKey: ['admin-moderation'],
    queryFn: fetchModerationQueue,
  });

  const onDone = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-moderation'] });
    queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
  };

  return (
    <AdminPermissionGate permission="moderation">
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}>
      {isLoading ? (
        <Text style={{ color: colors.textMuted, textAlign: 'center' }}>Loading…</Text>
      ) : items.length === 0 ? (
        <Card>
          <Text style={[styles.empty, { color: colors.textSecondary }]}>No pending items in the moderation queue.</Text>
        </Card>
      ) : (
        items.map((item) => <ModerationCard key={item.id} item={item} userId={user!.id} onDone={onDone} />)
      )}
    </ScrollView>
    </AdminPermissionGate>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  empty: { fontSize: FontSize.sm, textAlign: 'center' },
  item: { gap: Spacing.sm },
  pill: { alignSelf: 'flex-start', paddingHorizontal: Spacing.sm, paddingVertical: 4, borderRadius: 999 },
  pillText: { fontSize: FontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  reason: { fontSize: FontSize.md, fontWeight: '600' },
  preview: { fontSize: FontSize.sm, lineHeight: 20 },
  meta: { fontSize: FontSize.xs },
  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
  btn: { flex: 1 },
});
