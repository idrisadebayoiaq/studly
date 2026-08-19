import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { createGroupConversation } from '@/services/chat';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { FontSize, Spacing } from '@/constants/theme';

export default function CreateGroupScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [memberInput, setMemberInput] = useState('');

  const mutation = useMutation({
    mutationFn: () => {
      const memberIds = memberInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      return createGroupConversation(user!.id, title.trim(), memberIds);
    },
    onSuccess: (convId) => router.replace(`/chat/${convId}`),
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Input label="Group name" value={title} onChangeText={setTitle} placeholder="Study group, CS101..." />
      <Input
        label="Member user IDs (comma-separated)"
        value={memberInput}
        onChangeText={setMemberInput}
        placeholder="Paste user UUIDs for now"
        multiline
      />
      <Text style={[styles.hint, { color: colors.textMuted }]}>
        Tip: open a student profile and copy their ID, or message them directly from Discover.
      </Text>
      <Button title="Create Group" onPress={() => mutation.mutate()} loading={mutation.isPending} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, gap: Spacing.md },
  hint: { fontSize: FontSize.sm, lineHeight: 20 },
});
