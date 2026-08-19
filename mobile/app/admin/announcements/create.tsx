import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { createAnnouncement } from '@/services/announcements';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FontSize, Spacing } from '@/constants/theme';
import type { AnnouncementCategory } from '@/types/announcements';
import { ANNOUNCEMENT_CATEGORY_LABELS } from '@/types/announcements';

const CATEGORIES: AnnouncementCategory[] = ['feature_feedback', 'app_problems', 'other'];

export default function CreateAnnouncementScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<AnnouncementCategory>('feature_feedback');
  const [allowReplies, setAllowReplies] = useState(true);

  const mutation = useMutation({
    mutationFn: (publish: boolean) =>
      createAnnouncement(user!.id, { title, body, category, allow_replies: allowReplies, publish }),
    onSuccess: (_, publish) => {
      Alert.alert(
        publish ? 'Published' : 'Saved',
        publish ? 'All users were notified and can reply.' : 'Draft saved. Publish from the announcement screen.'
      );
      router.back();
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  const submit = (publish: boolean) => {
    if (!title.trim() || !body.trim()) {
      Alert.alert('Missing fields', 'Enter a title and message.');
      return;
    }
    mutation.mutate(publish);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
        <Card style={styles.section}>
          <Text style={[styles.hint, { color: colors.textSecondary }]}>
            Ask students what they think about a new feature, problems they face, or how to improve Studly. Users get a
            notification and can reply.
          </Text>
          <Input label="Title" value={title} onChangeText={setTitle} placeholder="e.g. What do you think of dark mode?" />
          <Input
            label="Message"
            value={body}
            onChangeText={setBody}
            placeholder="Describe what you want feedback on…"
            multiline
            style={{ minHeight: 120, textAlignVertical: 'top' }}
          />
        </Card>

        <Card style={styles.section}>
          <Text style={[styles.label, { color: colors.textMuted }]}>Category</Text>
          {CATEGORIES.map((cat) => (
            <Button
              key={cat}
              title={ANNOUNCEMENT_CATEGORY_LABELS[cat]}
              variant={category === cat ? 'primary' : 'secondary'}
              onPress={() => setCategory(cat)}
              style={{ marginBottom: Spacing.sm }}
            />
          ))}
          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>Allow user replies</Text>
            <Switch value={allowReplies} onValueChange={setAllowReplies} trackColor={{ true: colors.primary }} />
          </View>
        </Card>

        <Button title="Publish & notify all users" onPress={() => submit(true)} loading={mutation.isPending} />
        <Button title="Save as draft" variant="secondary" onPress={() => submit(false)} loading={mutation.isPending} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  section: { gap: Spacing.md },
  hint: { fontSize: FontSize.sm, lineHeight: 22 },
  label: { fontSize: FontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: Spacing.sm },
  switchLabel: { fontSize: FontSize.md, fontWeight: '500' },
});
