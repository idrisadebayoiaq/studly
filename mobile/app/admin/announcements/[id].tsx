import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import {
  closeAnnouncement,
  fetchAnnouncement,
  fetchAnnouncementReplies,
  publishAnnouncement,
} from '@/services/announcements';
import { ANNOUNCEMENT_CATEGORY_LABELS } from '@/types/announcements';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { FontSize, Spacing } from '@/constants/theme';

export default function AdminAnnouncementDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const queryClient = useQueryClient();

  const { data: announcement, refetch, isRefetching } = useQuery({
    queryKey: ['announcement', id],
    queryFn: () => fetchAnnouncement(id!),
    enabled: !!id,
  });

  const { data: replies = [] } = useQuery({
    queryKey: ['announcement-replies', id],
    queryFn: () => fetchAnnouncementReplies(id!),
    enabled: !!id,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-announcements'] });
    queryClient.invalidateQueries({ queryKey: ['announcement', id] });
    queryClient.invalidateQueries({ queryKey: ['announcement-replies', id] });
  };

  const publish = useMutation({
    mutationFn: () => publishAnnouncement(user!.id, id!),
    onSuccess: () => {
      Alert.alert('Published', 'All users have been notified.');
      invalidate();
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  const close = useMutation({
    mutationFn: () => closeAnnouncement(user!.id, id!),
    onSuccess: invalidate,
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  if (!announcement) return null;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}>
      <Card style={styles.section}>
        <Text style={[styles.category, { color: colors.primary }]}>{ANNOUNCEMENT_CATEGORY_LABELS[announcement.category]}</Text>
        <Text style={[styles.title, { color: colors.text }]}>{announcement.title}</Text>
        <Text style={[styles.body, { color: colors.textSecondary }]}>{announcement.body}</Text>
        <Text style={[styles.meta, { color: colors.textMuted }]}>
          {announcement.status} · {new Date(announcement.created_at).toLocaleString()}
        </Text>
        {announcement.status === 'draft' ? (
          <Button title="Publish now" onPress={() => publish.mutate()} loading={publish.isPending} style={{ marginTop: Spacing.sm }} />
        ) : null}
        {announcement.status === 'active' ? (
          <Button title="Close replies" variant="secondary" onPress={() => close.mutate()} loading={close.isPending} style={{ marginTop: Spacing.sm }} />
        ) : null}
      </Card>

      <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
        User replies ({replies.length})
      </Text>
      {replies.length === 0 ? (
        <Card>
          <Text style={[styles.empty, { color: colors.textSecondary }]}>No replies yet.</Text>
        </Card>
      ) : (
        replies.map((reply) => (
          <Card key={reply.id} style={styles.reply}>
            <View style={styles.replyHeader}>
              <Avatar uri={reply.profiles?.avatar_url} name={reply.profiles?.display_name} size={36} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.replyName, { color: colors.text }]}>
                  {reply.profiles?.display_name ?? reply.profiles?.username ?? 'Student'}
                </Text>
                <Text style={[styles.replyTime, { color: colors.textMuted }]}>
                  {new Date(reply.created_at).toLocaleString()}
                </Text>
              </View>
            </View>
            <Text style={[styles.replyBody, { color: colors.text }]}>{reply.content}</Text>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  section: { gap: Spacing.sm },
  category: { fontSize: FontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  title: { fontSize: FontSize.lg, fontWeight: '800' },
  body: { fontSize: FontSize.sm, lineHeight: 22 },
  meta: { fontSize: FontSize.xs },
  sectionTitle: { fontSize: FontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  empty: { fontSize: FontSize.sm, textAlign: 'center' },
  reply: { gap: Spacing.sm },
  replyHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  replyName: { fontSize: FontSize.sm, fontWeight: '700' },
  replyTime: { fontSize: FontSize.xs },
  replyBody: { fontSize: FontSize.sm, lineHeight: 22 },
});
