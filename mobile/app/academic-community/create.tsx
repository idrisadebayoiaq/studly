import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTheme } from '@/contexts/ThemeContext';
import { useActionMessage } from '@/contexts/ActionMessageContext';
import { createAcademicDiscussion } from '@/services/academic-community';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { FontSize, Spacing } from '@/constants/theme';

export default function CreateAcademicDiscussionScreen() {
  const { spaceId } = useLocalSearchParams<{ spaceId?: string }>();
  const { colors } = useTheme();
  const router = useRouter();
  const message = useActionMessage();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);

  const canSubmit = Boolean(spaceId) && title.trim().length > 0 && body.trim().length > 0;

  const submit = async () => {
    if (!canSubmit) return;
    setSaving(true);
    try {
      await createAcademicDiscussion({
        academicSpaceId: spaceId!,
        title,
        body,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['academic-discussions', spaceId] }),
        queryClient.invalidateQueries({ queryKey: ['academic-spaces'] }),
      ]);
      message.success('Discussion started');
      router.replace(`/academic-community/${spaceId}`);
    } catch (error) {
      message.error('Could not start discussion', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colors.text }]}>Start a discussion</Text>
      {!spaceId ? (
        <Card>
          <Text style={{ color: colors.error }}>Open this form from an academic space first.</Text>
        </Card>
      ) : (
        <>
          <Card style={styles.notice}>
            <Text style={{ color: colors.textSecondary }}>
              Discussions stay inside your verified academic scope. Keep posts respectful and on-topic.
            </Text>
          </Card>
          <Input label="Title" value={title} onChangeText={setTitle} placeholder="Discussion topic" />
          <Input
            label="Message"
            value={body}
            onChangeText={setBody}
            multiline
            numberOfLines={8}
            placeholder="Share your question or update"
            style={styles.body}
          />
          <Button title="Post discussion" onPress={submit} loading={saving} disabled={!canSubmit} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  title: { fontSize: FontSize.xl, fontWeight: '800' },
  notice: { gap: Spacing.xs },
  body: { minHeight: 160, textAlignVertical: 'top' },
});
