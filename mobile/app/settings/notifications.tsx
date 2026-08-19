import { Alert, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchNotificationPreferences, updateNotificationPreferences } from '@/services/notifications';
import { Card } from '@/components/ui/Card';
import { Spacing } from '@/constants/theme';
import type { NotificationPreferences } from '@/types/academic';

const TOGGLES: { key: keyof Omit<NotificationPreferences, 'user_id' | 'updated_at'>; label: string; desc: string }[] = [
  { key: 'push_enabled', label: 'Push notifications', desc: 'Master switch for remote pushes' },
  { key: 'task_reminders', label: 'Task reminders', desc: 'Due dates and task alerts' },
  { key: 'exam_reminders', label: 'Exam reminders', desc: 'Upcoming exams' },
  { key: 'lecture_reminders', label: 'Lecture reminders', desc: 'Classes from your timetable' },
  { key: 'chat_notifications', label: 'Chat', desc: 'New messages' },
  { key: 'community_notifications', label: 'Academic community', desc: 'Spaces and academic announcements' },
];

export default function NotificationPrefsScreen() {
  const { user } = useAuth();
  const { colors, fontSize: fs } = useTheme();
  const queryClient = useQueryClient();

  const { data: prefs } = useQuery({
    queryKey: ['notif-prefs', user?.id],
    queryFn: async () => {
      const existing = await fetchNotificationPreferences(user!.id);
      if (existing) return existing;
      return updateNotificationPreferences(user!.id, {
        push_enabled: true,
        task_reminders: true,
        exam_reminders: true,
        lecture_reminders: true,
        social_notifications: false,
        chat_notifications: true,
        community_notifications: true,
      });
    },
    enabled: !!user,
  });

  const mutation = useMutation({
    mutationFn: (updates: Partial<NotificationPreferences>) => updateNotificationPreferences(user!.id, updates),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notif-prefs'] }),
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Text style={[styles.intro, { color: colors.textSecondary, fontSize: fs.sm }]}>
        Choose which reminders and alerts you want from Studly.
      </Text>
      <Card style={styles.card}>
        {TOGGLES.map((t) => (
          <View key={t.key} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: colors.text, fontSize: fs.md }]}>{t.label}</Text>
              <Text style={[styles.desc, { color: colors.textMuted, fontSize: fs.xs }]}>{t.desc}</Text>
            </View>
            <Switch
              value={!!prefs?.[t.key]}
              onValueChange={(v) => mutation.mutate({ [t.key]: v })}
              trackColor={{ true: colors.primary }}
            />
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  intro: { lineHeight: 22 },
  card: { gap: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  label: { fontWeight: '600' },
  desc: { marginTop: 2 },
});
