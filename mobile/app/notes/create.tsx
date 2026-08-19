import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { createNote } from '@/services/academic';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Spacing } from '@/constants/theme';

export default function CreateNoteScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  const mutation = useMutation({
    mutationFn: () => createNote(user!.id, { title: title.trim(), content: content.trim() || null, course_id: null, course_offering_id: null, is_pinned: false, is_favourite: false }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['notes'] }); router.back(); },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: colors.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content}>
        <Input label="Title" value={title} onChangeText={setTitle} placeholder="Chapter 4 summary" />
        <Input label="Content" value={content} onChangeText={setContent} multiline numberOfLines={8} style={{ minHeight: 160, textAlignVertical: 'top' }} />
        <Button title="Save Note" onPress={() => mutation.mutate()} loading={mutation.isPending} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 }, content: { padding: Spacing.lg, gap: Spacing.md } });
