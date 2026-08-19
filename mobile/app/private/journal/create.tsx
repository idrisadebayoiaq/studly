import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { createPrivateJournal } from '@/services/private';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Spacing } from '@/constants/theme';

export default function CreateJournalScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(new Date().toLocaleDateString());
  const [content, setContent] = useState('');

  const mutation = useMutation({
    mutationFn: () => createPrivateJournal(user!.id, title, content),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['private-items'] });
      router.back();
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content}>
        <Input label="Date / Title" value={title} onChangeText={setTitle} />
        <Input label="Entry" value={content} onChangeText={setContent} multiline numberOfLines={12} placeholder="How was your day?" style={{ minHeight: 200, textAlignVertical: 'top' }} />
        <Button title="Save Entry" onPress={() => mutation.mutate()} loading={mutation.isPending} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ content: { padding: Spacing.lg, gap: Spacing.md } });
