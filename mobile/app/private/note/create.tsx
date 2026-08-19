import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { createPrivateNote } from '@/services/private';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Spacing } from '@/constants/theme';

export default function CreatePrivateNoteScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  const mutation = useMutation({
    mutationFn: () => createPrivateNote(user!.id, title.trim() || 'Untitled', content),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['private-items'] });
      router.back();
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content}>
        <Input label="Title" value={title} onChangeText={setTitle} placeholder="Note title" />
        <Input label="Content" value={content} onChangeText={setContent} multiline numberOfLines={10} placeholder="Write privately..." style={{ minHeight: 160, textAlignVertical: 'top' }} />
        <Button title="Save" onPress={() => mutation.mutate()} loading={mutation.isPending} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ content: { padding: Spacing.lg, gap: Spacing.md } });
