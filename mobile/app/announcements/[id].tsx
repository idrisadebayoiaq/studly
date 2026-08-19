import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import {
  fetchAnnouncement,
  fetchAnnouncementReplies,
  postAnnouncementReply,
} from '@/services/announcements';
import { ANNOUNCEMENT_CATEGORY_LABELS } from '@/types/announcements';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Avatar } from '@/components/ui/Avatar';
import { FontSize, Spacing } from '@/constants/theme';

export default function AnnouncementDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [reply, setReply] = useState('');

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

  const mutation = useMutation({
    mutationFn: () => postAnnouncementReply(id!, user!.id, reply),
    onSuccess: () => {
      setReply('');
      queryClient.invalidateQueries({ queryKey: ['announcement-replies', id] });
      Alert.alert('Sent', 'Thank you for your feedback!');
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  if (!announcement) return null;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}>
        <Card style={styles.section}>
          <Text style={[styles.category, { color: colors.primary }]}>{ANNOUNCEMENT_CATEGORY_LABELS[announcement.category]}</Text>
          <Text style={[styles.title, { color: colors.text }]}>{announcement.title}</Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>{announcement.body}</Text>
        </Card>

        {announcement.allow_replies ? (
          <Card style={styles.section}>
            <Text style={[styles.label, { color: colors.textMuted }]}>Your reply</Text>
            <Input
              value={reply}
              onChangeText={setReply}
              placeholder="Share your thoughts, problems, or suggestions…"
              multiline
              style={{ minHeight: 100, textAlignVertical: 'top' }}
            />
            <Button title="Submit reply" onPress={() => mutation.mutate()} loading={mutation.isPending} />
          </Card>
        ) : null}

        <Text style={[styles.label, { color: colors.textMuted }]}>Community replies ({replies.length})</Text>
        {replies.map((r) => (
          <Card key={r.id} style={styles.reply}>
            <View style={styles.replyHeader}>
              <Avatar uri={r.profiles?.avatar_url} name={r.profiles?.display_name} size={32} />
              <Text style={[styles.replyName, { color: colors.text }]}>
                {r.profiles?.display_name ?? 'Student'}
              </Text>
            </View>
            <Text style={[styles.replyBody, { color: colors.text }]}>{r.content}</Text>
          </Card>
        ))}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  section: { gap: Spacing.sm },
  category: { fontSize: FontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  title: { fontSize: FontSize.lg, fontWeight: '800' },
  body: { fontSize: FontSize.sm, lineHeight: 22 },
  label: { fontSize: FontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  reply: { gap: Spacing.sm },
  replyHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  replyName: { fontSize: FontSize.sm, fontWeight: '600' },
  replyBody: { fontSize: FontSize.sm, lineHeight: 22 },
});
